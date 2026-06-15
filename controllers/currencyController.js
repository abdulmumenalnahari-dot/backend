const { readData } = require('../helpers/fileHelper');

const currencyController = {

  // ─── جلب جميع العملات المدعومة ───────────────────────────────────────────
  getAllCurrencies: (req, res) => {
    try {
      const data = readData('currencies.json');
      const lang = req.lang || 'ar';

      const currencies = Object.keys(data.rates).map(code => ({
        code,
        symbol: data.symbols[code] || code,
        name: data.names[code] ? data.names[code][lang] : code,
        rate: data.rates[code]
      }));

      res.json({
        baseCurrency: data.baseCurrency,
        lastUpdated: data.lastUpdated,
        currencies
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: req.t('حدث خطأ في السيرفر', 'Internal server error') });
    }
  },

  // ─── تحويل مبلغ من عملة إلى أخرى ────────────────────────────────────────
  convertCurrency: (req, res) => {
    try {
      const { amount, from = 'SAR', to } = req.query;

      if (!amount || !to) {
        return res.status(400).json({
          message: req.t('amount و to مطلوبان', 'amount and to are required')
        });
      }

      const parsed = parseFloat(amount);
      if (isNaN(parsed) || parsed < 0) {
        return res.status(400).json({
          message: req.t('قيمة المبلغ غير صالحة', 'Invalid amount value')
        });
      }

      const data = readData('currencies.json');

      if (!data.rates[from.toUpperCase()]) {
        return res.status(400).json({
          message: req.t(`العملة ${from} غير مدعومة`, `Currency ${from} is not supported`)
        });
      }
      if (!data.rates[to.toUpperCase()]) {
        return res.status(400).json({
          message: req.t(`العملة ${to} غير مدعومة`, `Currency ${to} is not supported`)
        });
      }

      const fromCode = from.toUpperCase();
      const toCode   = to.toUpperCase();

      // تحويل: amount(from) → SAR → to
      const amountInSAR   = parsed / data.rates[fromCode];
      const convertedAmount = parseFloat((amountInSAR * data.rates[toCode]).toFixed(4));

      res.json({
        from: {
          code:   fromCode,
          symbol: data.symbols[fromCode],
          name:   data.names[fromCode]?.[req.lang] || fromCode,
          amount: parsed
        },
        to: {
          code:   toCode,
          symbol: data.symbols[toCode],
          name:   data.names[toCode]?.[req.lang] || toCode,
          amount: convertedAmount
        },
        rate:        parseFloat((data.rates[toCode] / data.rates[fromCode]).toFixed(6)),
        lastUpdated: data.lastUpdated
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: req.t('حدث خطأ في السيرفر', 'Internal server error') });
    }
  },

  // ─── تحويل سلة / قائمة أسعار إلى عملة معينة دفعة واحدة ─────────────────
  convertBulk: (req, res) => {
    try {
      const { to = 'SAR', amounts } = req.body;

      if (!amounts || !Array.isArray(amounts) || amounts.length === 0) {
        return res.status(400).json({
          message: req.t('amounts يجب أن يكون مصفوفة من الأرقام', 'amounts must be an array of numbers')
        });
      }

      const data    = readData('currencies.json');
      const toCode  = to.toUpperCase();

      if (!data.rates[toCode]) {
        return res.status(400).json({
          message: req.t(`العملة ${to} غير مدعومة`, `Currency ${to} is not supported`)
        });
      }

      const rate = data.rates[toCode]; // نفترض الأسعار الأصلية بـ SAR

      const converted = amounts.map(amt => ({
        original: parseFloat(amt),
        converted: parseFloat((parseFloat(amt) * rate).toFixed(2)),
        currency: toCode,
        symbol: data.symbols[toCode]
      }));

      res.json({
        currency: toCode,
        symbol: data.symbols[toCode],
        name: data.names[toCode]?.[req.lang] || toCode,
        rate,
        results: converted,
        lastUpdated: data.lastUpdated
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: req.t('حدث خطأ في السيرفر', 'Internal server error') });
    }
  },

  // ─── [ADMIN] تحديث أسعار الصرف يدوياً ────────────────────────────────────
  updateRates: (req, res) => {
    try {
      const { rates } = req.body;
      if (!rates || typeof rates !== 'object') {
        return res.status(400).json({ message: 'rates object مطلوب' });
      }

      const fs   = require('fs');
      const path = require('path');
      const filePath = path.join(__dirname, '../data/currencies.json');
      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

      // تحديث الأسعار المُرسَلة فقط
      for (const [code, rate] of Object.entries(rates)) {
        if (data.rates[code.toUpperCase()] !== undefined) {
          data.rates[code.toUpperCase()] = parseFloat(rate);
        }
      }
      data.lastUpdated = new Date().toISOString().split('T')[0];

      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
      res.json({ message: 'تم تحديث أسعار الصرف', lastUpdated: data.lastUpdated, updatedCount: Object.keys(rates).length });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'حدث خطأ في السيرفر' });
    }
  }
};

module.exports = currencyController;
