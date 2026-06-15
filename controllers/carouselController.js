const { readData } = require('../helpers/fileHelper');

const carouselController = {
  getCarouselImages: (req, res) => {
    const carouselImages = readData('carousel.json');
    res.json(carouselImages);
  }
};

module.exports = carouselController;