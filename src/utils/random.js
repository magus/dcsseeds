const random = () => Math.random();

// min and max are both included, every number is equally likely
const randomInt = (max = 9, min = 0) => Math.floor(random() * (max - min + 1)) + min;

const randomElement = (array) => array[randomInt(array.length - 1)];

module.exports = {
  random,
  randomInt,
  randomElement,
};
