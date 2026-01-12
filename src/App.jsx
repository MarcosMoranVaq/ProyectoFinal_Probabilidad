// src/App.jsx
import { useState, useEffect } from 'react';
import { 
  Z_VALUES, 
  calcularParaMedia, 
  calcularParaProporcion, 
  calcularEstadisticasPiloto, 
  calcularProporcionPiloto 
} from './utils/formulas';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

function App() {
  // --- ESTADOS ---
  const [modo, setModo] = useState('media'); // 'media' o 'proporcion'
  const [confianza, setConfianza] = useState(0.95);
  const [error, setError] = useState('');
  
  // Inputs específicos
  const [sigma, setSigma] = useState('');      
  const [p, setP] = useState('');              
  
  // Resultados
  const [resultado, setResultado] = useState(null);
  const [datosGrafica, setDatosGrafica] = useState([]);

  // --- LÓGICA: CARGAR CSV ---
  // --- LÓGICA MEJORADA: CARGAR CSV MULTICOLUMNA ---
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target.result;
      const lines = text.split('\n').map(line => line.trim()).filter(line => line !== '');

      if (lines.length < 2) {
        alert("El archivo está vacío o no tiene datos suficientes.");
        return;
      }

      // Detectar si hay comas en la primera línea de datos (ignora encabezado si parece texto)
      const primeraLineaDatos = lines[1] || lines[0]; 
      const tieneComas = primeraLineaDatos.includes(',');

      let valores = [];

      if (tieneComas) {
        // --- MODO MULTICOLUMNA ---
        // Preguntar al usuario qué columna quiere analizar
        // Mostramos la primera línea para que se guíe
        const encabezados = lines[0];
        const indiceInput = prompt(
          `Tu CSV tiene varias columnas:\n"${encabezados}"\n\n¿Qué número de columna quieres analizar? (Empieza en 0)\nEj: 0 para la primera, 1 para la segunda...`, 
          "0"
        );

        if (indiceInput === null) return; // Usuario canceló
        const colIndex = parseInt(indiceInput);

        // Extraer solo esa columna
        valores = lines.map(line => {
            const columnas = line.split(',');
            // Intentamos limpiar el dato de esa columna
            const dato = columnas[colIndex] ? columnas[colIndex].trim() : '';
            return Number(dato);
        }).filter(num => !isNaN(num));

      } else {
        // --- MODO SIMPLE (UNA COLUMNA) ---
        valores = lines
          .filter(line => !isNaN(line))
          .map(Number);
      }

      if (valores.length < 2) {
        alert("No se pudieron extraer datos numéricos válidos de la columna seleccionada.");
        return;
      }

      // Calcular según el modo activo
      if (modo === 'media') {
        const stats = calcularEstadisticasPiloto(valores);
        setSigma(stats.desviacion.toFixed(4));
        alert(`Éxito: Se analizaron ${valores.length} filas.\nDesviación Estándar (s): ${stats.desviacion.toFixed(4)}`);
      } else {
        const prop = calcularProporcionPiloto(valores);
        setP(prop.toFixed(4));
        alert(`Éxito: Se analizaron ${valores.length} filas.\nProporción (p): ${prop.toFixed(4)}`);
      }
    };
    reader.readAsText(file);
  };

  // --- EFECTO: CALCULAR AUTOMÁTICAMENTE ---
  useEffect(() => {
    const z = Z_VALUES[confianza];
    const errorNum = parseFloat(error);
    let res = null;

    // 1. Cálculo Principal
    if (modo === 'media' && sigma && errorNum > 0) {
      res = calcularParaMedia(z, parseFloat(sigma), errorNum);
    } else if (modo === 'proporcion' && errorNum > 0) {
      res = calcularParaProporcion(z, p === '' ? null : p, errorNum);
    }
    setResultado(res);

    // 2. Generar Gráfica (Sensibilidad n vs Error)
    if (res) {
      const datos = [];
      const paso = errorNum / 5; // Generamos puntos alrededor del error elegido
      
      // Creamos 10 puntos de simulación
      for (let i = 1; i <= 10; i++) {
        const e_sim = paso * i; 
        let n_sim = 0;
        
        if (modo === 'media') {
            n_sim = calcularParaMedia(z, parseFloat(sigma), e_sim).n_redondeado;
        } else {
            n_sim = calcularParaProporcion(z, p === '' ? null : p, e_sim).n_redondeado;
        }
        
        datos.push({ error: e_sim.toFixed(4), n: n_sim });
      }
      setDatosGrafica(datos);
    } else {
      setDatosGrafica([]);
    }

  }, [modo, confianza, error, sigma, p]);

  // --- RENDERIZADO (VISTA) ---
  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          
          <div className="card shadow mb-4">
            <div className="card-header bg-primary text-white text-center">
              <h2 className="mb-0">Calculadora de Muestreo</h2>
              <small>Probabilidad y Estadística - Opción 4</small>
            </div>
            
            <div className="card-body">
              {/* 1. SELECTOR DE MODO */}
              <div className="d-flex justify-content-center mb-4">
                <div className="btn-group w-100" role="group">
                  <button 
                    className={`btn ${modo === 'media' ? 'btn-dark' : 'btn-outline-dark'}`}
                    onClick={() => {setModo('media'); setResultado(null); setError(''); setSigma('');}}
                  >
                    Estimar MEDIA (Promedio)
                  </button>
                  <button 
                    className={`btn ${modo === 'proporcion' ? 'btn-dark' : 'btn-outline-dark'}`}
                    onClick={() => {setModo('proporcion'); setResultado(null); setError(''); setP('');}}
                  >
                    Estimar PROPORCIÓN (%)
                  </button>
                </div>
              </div>

              {/* 2. CARGA DE CSV (PILOTO) */}
              <div className="alert alert-secondary d-flex justify-content-between align-items-center">
                <div>
                  <strong>¿Estudio Piloto?</strong>
                  <br/>
                  <small style={{fontSize: '0.8rem'}}>
                    Sube un .csv para calcular {modo === 'media' ? 'la desviación (σ)' : 'la proporción (p)'} automáticamente.
                  </small>
                </div>
                <input type="file" accept=".csv" className="form-control w-50" onChange={handleFileUpload} />
              </div>

              {/* 3. INPUTS MANUALES */}
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label fw-bold">Nivel de Confianza</label>
                  <select className="form-select" value={confianza} onChange={(e) => setConfianza(parseFloat(e.target.value))}>
                    <option value={0.90}>90% (Z = 1.645)</option>
                    <option value={0.95}>95% (Z = 1.96)</option>
                    <option value={0.99}>99% (Z = 2.576)</option>
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-bold">Error Máximo (E)</label>
                  <input 
                    type="number" 
                    className="form-control" 
                    placeholder={modo === 'media' ? "Ej. 10 unidades" : "Ej. 0.05 (5%)"}
                    value={error}
                    onChange={(e) => setError(e.target.value)}
                  />
                </div>

                {modo === 'media' ? (
                  <div className="col-12">
                    <label className="form-label fw-bold text-primary">Desviación Estándar (σ)</label>
                    <input 
                      type="number" 
                      className="form-control" 
                      placeholder="Ingresa valor o sube CSV arriba"
                      value={sigma}
                      onChange={(e) => setSigma(e.target.value)}
                    />
                  </div>
                ) : (
                  <div className="col-12">
                    <label className="form-label fw-bold text-primary">Proporción Estimada (p)</label>
                    <input 
                      type="number" 
                      className="form-control" 
                      placeholder="0 a 1. Vacío = 0.5 (Conservador)"
                      value={p}
                      onChange={(e) => setP(e.target.value)}
                    />
                    <small className="text-muted">Si no tienes dato previo, deja vacío para usar p=0.5</small>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4. RESULTADOS */}
          {resultado && (
            <div className="card border-success mb-4 text-center shadow-sm">
              <div className="card-body">
                <h4 className="text-success">Tamaño de Muestra Recomendado</h4>
                <h1 className="display-3 fw-bold my-3">{resultado.n_redondeado}</h1>
                <p className="mb-0 text-muted">Cálculo exacto: {resultado.n.toFixed(4)}</p>
                <hr />
                <div className="text-start small bg-light p-2 rounded">
                  <strong>Supuestos del modelo:</strong>
                  <ul className="mb-0 ps-3">
                    <li>Población infinita y muestreo aleatorio simple.</li>
                    <li>Distribución normal aproximada (Teorema del Límite Central).</li>
                    <li>Redondeo al entero superior (Math.ceil) para garantizar confianza.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* 5. GRÁFICA (PUNTOS EXTRA) */}
          {datosGrafica.length > 0 && (
            <div className="card shadow-sm">
               <div className="card-header bg-white">
                 <h5 className="mb-0">Curva de Sensibilidad (n vs Error)</h5>
               </div>
               <div className="card-body" style={{ height: 300 }}>
                 <ResponsiveContainer width="100%" height="100%">
                   <LineChart data={datosGrafica}>
                     <CartesianGrid strokeDasharray="3 3" />
                     <XAxis dataKey="error" label={{ value: 'Error (E)', position: 'insideBottom', offset: -5 }} />
                     <YAxis label={{ value: 'Tamaño (n)', angle: -90, position: 'insideLeft' }} />
                     <Tooltip />
                     <Legend verticalAlign="top" height={36}/>
                     <Line type="monotone" dataKey="n" stroke="#8884d8" name="Tamaño de Muestra" strokeWidth={3} dot={false} />
                   </LineChart>
                 </ResponsiveContainer>
                 <p className="text-center text-muted small mt-2">
                   Muestra cómo disminuye "n" si aceptamos un mayor margen de error.
                 </p>
               </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default App;