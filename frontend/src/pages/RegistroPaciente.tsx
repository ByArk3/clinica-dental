import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/recursos';
import { useAuth } from '../auth';
import { FormPaciente } from '../components/FormPaciente';

/** CU-03 (web): el paciente crea su cuenta y pasa directo a reservar. */
// i_registroPaciente — Diagrama de Secuencia 10 y de Colaboración 10: Registrar paciente – web
export default function RegistroPaciente() {
  const { setUsuario } = useAuth();
  const navegar = useNavigate();
  return (
    <div className="pantalla-acceso">
      <div className="tarjeta" style={{ maxWidth: 760, width: '100%' }}>
        <h1 className="h5">Crear cuenta de paciente</h1>
        <p className="text-muted small">Si ya se atendió en la clínica, use el mismo DNI: su cuenta se vinculará a su ficha.</p>
        <FormPaciente
          conCuenta
          textoBoton="Crear cuenta"
          onEnviar={async (datos) => {
            // [Secuencia 10 · 3] ingresar datos y clic en «Crear cuenta» → i_registroPaciente
            // [Secuencia 10 · 4] registrarCuentaPaciente(datos) → c_registrarCuentaPaciente
            setUsuario(await authApi.registroPaciente(datos));
            // [Secuencia 10 · 13] abrir → i_reservaWeb
            navegar('/reservar');
          }}
        />
        <Link to="/login" className="d-block mt-3 small">Ya tengo cuenta</Link>
      </div>
    </div>
  );
}
