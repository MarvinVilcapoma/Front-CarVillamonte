/**
 * Desarrollo: la API corre en el puerto 5232 de la misma máquina que sirve el front.
 * Así funciona igual en localhost y desde otro equipo de la red (npm run red).
 * Para usar otra API sin tocar el código: localStorage.setItem('car.urlApi', 'http://localhost:5299') y recargar.
 */
export const environment = {
  produccion: false,
  urlApi: localStorage.getItem('car.urlApi') ?? `${location.protocol}//${location.hostname}:5232`
};
