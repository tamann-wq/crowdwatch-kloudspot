import api from './api';


const post = async (path, body, signal) => (await api.post(path, body, { signal })).data;


export const getFootfall = (range, { signal } = {}) => post('/api/analytics/footfall', range, signal);


export const getDwell = (range, { signal } = {}) => post('/api/analytics/dwell', range, signal);


export const getOccupancy = (range, { signal } = {}) => post('/api/analytics/occupancy', range, signal);


export const getDemographics = (range, { signal } = {}) => post('/api/analytics/demographics', range, signal);


export const getEntryExit = ({ pageNumber = 1, pageSize = 50, ...range }, { signal } = {}) =>
  post('/api/analytics/entry-exit', { ...range, pageNumber, pageSize }, signal);
