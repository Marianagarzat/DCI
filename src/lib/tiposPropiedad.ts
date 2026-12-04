// Tipos confirmados por DCI. Oficina se conserva para registros históricos.
export const tipos: Record<string, string> = {
  house: 'Casa', apartment: 'Departamento', land: 'Terreno',
  commercial: 'Local comercial', industrial: 'Nave industrial',
  country_house: 'Quinta', warehouse: 'Bodega', office: 'Oficina'
}
export const tiposActivos = Object.keys(tipos).filter(t => t !== 'office')
export const clasificaciones: Record<string, string> = {
  vertical: 'Vivienda vertical', horizontal: 'Vivienda horizontal',
  commercial: 'Comercial', land: 'Terreno', industrial: 'Industrial'
}
export const tipoClase: Record<string, string> = {
  house: 'horizontal', apartment: 'vertical', land: 'land', commercial: 'commercial',
  industrial: 'industrial', country_house: 'horizontal', warehouse: 'industrial', office: 'commercial'
}
export function aplicaCampo(tipo: string, campo: string): boolean {
  if (['clear_height_m', 'loading_docks'].includes(campo)) return tipo === 'industrial' || tipo === 'warehouse'
  if (tipo === 'land') return ['land_m2','front_m','depth_m','area_m2'].includes(campo)
  if (campo === 'bedrooms') return ['house','apartment','country_house'].includes(tipo)
  if (['land_m2','front_m','depth_m'].includes(campo)) return !['apartment','office'].includes(tipo)
  if (campo === 'floor_number') return ['apartment','office','commercial'].includes(tipo)
  return true
}
