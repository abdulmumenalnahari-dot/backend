const { readData } = require('../helpers/fileHelper');

const countryController = {
  getAllCountries: (req, res) => {
    const countries = readData('countries.json');
    res.json(countries);
  }
};

module.exports = countryController;
