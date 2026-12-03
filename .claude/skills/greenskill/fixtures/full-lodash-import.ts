import _ from 'lodash';

export function uniqueYears(years: number[]) {
	return _.uniq(years);
}
