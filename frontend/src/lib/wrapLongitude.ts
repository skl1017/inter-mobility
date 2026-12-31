// Brings any longitude back between -180 and 180.
export const wrapLongitude = (longitude: number) =>
  ((((longitude + 180) % 360) + 360) % 360) - 180
