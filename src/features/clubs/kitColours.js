import { makeId } from '../../utils/ids.js';

export function createDefaultKitColour(name = 'Home') {
  return {
    id: makeId(),
    name,
    primary: '#263b30',
    secondary: '#ffffff',
  };
}
