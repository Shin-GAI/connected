const geoip = {
  lookup: (_ip: string) => ({
    country: 'DE',
    region: '',
    city: '',
    ll: [0, 0] as [number, number],
    timezone: 'Europe/Berlin',
  }),
}

export default geoip
module.exports = geoip
