const carouselImages = require('../data/carousel');

const carouselController = {
  getCarouselImages: (req, res) => {
    res.json(carouselImages);
  }
};

module.exports = carouselController; 