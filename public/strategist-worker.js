import { searchStrategies } from './strategist.js';

self.addEventListener('message', ({ data }) => {
  try {
    const result = searchStrategies(data, progress => self.postMessage({ type: 'progress', progress }));
    self.postMessage({ type: 'result', result });
  } catch (error) {
    self.postMessage({ type: 'error', message: error.message });
  }
});
