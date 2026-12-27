const crypto = require('crypto');

// min and max are both included, every number is equally likely
const randomInt = (max = 9, min = 0) => crypto.randomInt(min, max + 1);

const randomElement = (array) => array[randomInt(array.length - 1)];

module.exports = {
  randomInt,
  randomElement,
};
