import country from 'flag-icons/country.json';

const countries = new Map<string, string>(
    country.map((country) => [country.code.toUpperCase(), country.name])
);

export default countries;
