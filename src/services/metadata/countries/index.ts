import data from './countries.json';

const countries = new Map<string, string>(data as [string, string][]);

export default countries;
