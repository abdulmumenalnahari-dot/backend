const { readData } = require('../helpers/fileHelper');

const categoryController = {
  getAllCategories: (req, res) => {
    const categories = readData('categories.json');
    res.json(categories);
  },

  getCategoryById: (req, res) => {
    const categories = readData('categories.json');
    const category = categories.find(c => c.id === parseInt(req.params.id));
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }
    res.json(category);
  }
};

module.exports = categoryController;