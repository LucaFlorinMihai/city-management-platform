// Pe un telefon fizic, setați EXPO_PUBLIC_API_URL în .env la IP-ul din rețeaua locală al calculatorului.
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8081'
export const AUTH0_CONFIG = {
  domain: 'dev-62jv1lnwlfsbj5dq.us.auth0.com',
  clientId: 'bNj7g95y8cXkOwYrsK507yUKeHmyc3Su',
  audience: 'https://api.citymanagement.com',
}
