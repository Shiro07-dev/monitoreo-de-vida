export const obtenerPrecioCripto = async (simbolo = 'BTCUSDT') => {
  try {
    const respuesta = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${simbolo}`);
    const datos = await respuesta.json();
    return parseFloat(datos.price);
  } catch (error) {
    return 0;
  }
};