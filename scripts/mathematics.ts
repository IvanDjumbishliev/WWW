const range = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, index) => start + index);

const divisors = (value: number) => range(1, value).filter((divisor) => value % divisor === 0);
const primes = range(2, 60).filter((value) => divisors(value).length === 2);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export const mathematicsQuestions = [
  { id: 'squares', prompt: 'Name a positive perfect square between 1 and 150, inclusive.',
    answers: range(1, 12).map((number) => number ** 2) },
  { id: 'cubes', prompt: 'Name a positive perfect cube between 1 and 750, inclusive.',
    answers: range(1, 9).map((number) => number ** 3) },
  { id: 'triangular', prompt: 'Name a positive triangular number below 100.',
    answers: range(1, 13).map((number) => number * (number + 1) / 2) },
  { id: 'two-digit-primes', prompt: 'Name a two-digit prime number.',
    answers: [11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97] },
  { id: 'powers-of-two', prompt: 'Name an integer power of 2 between 1 and 1500, inclusive.',
    answers: range(0, 10).map((number) => 2 ** number) },
  { id: 'factorials', prompt: 'Name a factorial of a nonnegative integer that is less than one million.',
    answers: [1, 2, 6, 24, 120, 720, 5040, 40320, 362880] },
  { id: 'abundant', prompt: 'Name a positive abundant number below 61.',
    answers: range(1, 60).filter((value) => sum(divisors(value)) > 2 * value) },
  { id: 'deficient-odd', prompt: 'Name a two-digit odd composite number below 50 that is deficient.',
    answers: range(10, 49).filter((value) => value % 2 !== 0 && divisors(value).length > 2 && sum(divisors(value)) < 2 * value) },
  { id: 'semiprimes', prompt: 'Name a positive semiprime below 30, counting repeated prime factors.',
    answers: range(1, 29).filter((value) => primes.some((prime) => value % prime === 0 && primes.includes(value / prime))) },
  { id: 'highly-composite', prompt: 'Name a highly composite number below 101, including 1.',
    answers: range(1, 100).filter((value) => range(1, value - 1).every((earlier) => divisors(value).length > divisors(earlier).length)) },
  { id: 'lucas', prompt: 'Name a positive Lucas number below 250, starting with 2 and 1.',
    answers: [2, 1, 3, 4, 7, 11, 18, 29, 47, 76, 123, 199] },
  { id: 'harshad', prompt: 'Name a two-digit number below 40 divisible by the sum of its decimal digits.',
    answers: range(10, 39).filter((value) => value % (Math.floor(value / 10) + value % 10) === 0) },
  { id: 'square-free', prompt: 'Name a square-free composite number between 20 and 40, inclusive.',
    answers: range(20, 40).filter((value) => divisors(value).length > 2 &&
      primes.every((prime) => value % (prime * prime) !== 0)) },
  { id: 'fibonacci', prompt: 'Name a positive Fibonacci number below 500.',
    answers: [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377] },
].map(({ answers, ...question }) => ({
  ...question, category: 'Mathematics', subcategory: 'Number sequences',
  sources: [], answers: answers.map((value) => [String(value)]),
}));
