export const obtenerTasaDolar = async () => {
  try {
    const respuesta = await fetch('https://ve.dolarapi.com/v1/dolares/oficial');
    if (!respuesta.ok) throw new Error('Error');
    const datos = await respuesta.json();
    return datos.promedio; 
  } catch (error) {
    return 936.35;
  }
};