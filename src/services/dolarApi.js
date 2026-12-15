export const obtenerTasaDolar = async () => {
  try {
    const respuesta = await fetch('https://ve.dolarapi.com/v1/dolares/oficial');
    if (!respuesta.ok) throw new Error('Error obteniendo tasa');
    const datos = await respuesta.json();
    return Number(datos.promedio) || 936.35;
  } catch (error) {
    console.error('DolarApi:', error);
    return 936.35;
  }
};