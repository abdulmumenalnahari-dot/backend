const products = require('../data/products');

const productController = {
  getAllProducts: (req, res) => {
    res.json(products);
  },

  getProductById: (req, res) => {
    const product = products.find(p => p.id === parseInt(req.params.id));
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json(product);
  },

  getFeaturedProducts: (req, res) => {
    const featuredProducts = products.filter(p => p.rating >= 4.5);
    res.json(featuredProducts.slice(0, 6));
  },

  getProductsByCategory: (req, res) => {
    const categoryProducts = products.filter(p => 
      p.category.toLowerCase() === req.params.category.toLowerCase()
    );
    res.json(categoryProducts);
  },

  searchProducts: (req, res) => {
    const { query } = req.query;
    const searchResults = products.filter(p => 
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.description.toLowerCase().includes(query.toLowerCase())
    );
    res.json(searchResults);
  }
};

module.exports = productController;