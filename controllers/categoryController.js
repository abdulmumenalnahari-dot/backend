const categories = require('../data/categories');

const categoryController = {
  getAllCategories: (req, res) => {
    res.json(categories);
  },

  getCategoryById: (req, res) => {
    const category = categories.find(c => c.id === parseInt(req.params.id));
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }
    res.json(category);
  }
};

module.exports = categoryController;