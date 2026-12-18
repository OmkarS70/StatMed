import { useEffect, useRef, useState } from 'react';
import { socket } from './socket';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function App() {
  const [role, setRole] = useState('patient');
  const [socketId, setSocketId] = useState('');

  // Patient state
  const [medicineName, setMedicineName] = useState('Epinephrine Auto-Injector');
  const [lng, setLng] = useState('73.0875');
  const [lat, setLat] = useState('19.2188');
  const [activePing, setActivePing] = useState(null);
  const [resolvedInfo, setResolvedInfo] = useState(null);
  const [patientStatus, setPatientStatus] = useState('');

  // Pharmacy state
  const [pharmacyId, setPharmacyId] = useState('');
  const [registeredId, setRegisteredId] = useState('');
  const [incomingPings, setIncomingPings] = useState([]);
  const [claimBanner, setClaimBanner] = useState('');

  const registeredPharmacyIdRef = useRef('');

  useEffect(() => {
    const onConnect = () => {
      setSocketId(socket.id || '');
      if (registeredPharmacyIdRef.current) {
        socket.emit('register_pharmacy', registeredPharmacyIdRef.current);
        setClaimBanner(
          `Reconnected & re-joined room pharmacy_${registeredPharmacyIdRef.current}`
        );
      }
    };

    const onPingResolved = (payload) => {
      setResolvedInfo(payload);
      setPatientStatus('Claimed by a nearby pharmacy.');
    };

    const onIncomingPing = (payload) => {
      setIncomingPings((prev) => {
        if (prev.some((p) => p.pingId === payload.pingId)) return prev;
        return [payload, ...prev];
      });
    };

    const onPingClosed = (payload) => {
      setIncomingPings((prev) => prev.filter((p) => p.pingId !== payload.pingId));
    };

    if (socket.connected) {
      setSocketId(socket.id || '');
    }

    socket.on('connect', onConnect);
    socket.on('ping_resolved', onPingResolved);
    socket.on('incoming_ping', onIncomingPing);
    socket.on('ping_closed', onPingClosed);

    return () => {
      socket.off('connect', onConnect);
      socket.off('ping_resolved', onPingResolved);
      socket.off('incoming_ping', onIncomingPing);
      socket.off('ping_closed', onPingClosed);
    };
  }, []);

  const handleSendPing = async (e) => {
    e.preventDefault();
    setResolvedInfo(null);
    setPatientStatus('Sending emergency ping...');

    try {
      const res = await fetch(`${API_URL}/api/pings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicineName: medicineName.trim(),
          coordinates: [Number(lng), Number(lat)],
          patientSocketId: socket.id || socketId || undefined
        })
      });
      const data = await res.json();

      if (!res.ok) {
        setPatientStatus(data.message || 'Failed to send ping.');
        return;
      }

      setActivePing(data);
      setPatientStatus(
        `Ping sent (${data.pingedCount || 0} nearby pharmacy match(es)). Waiting for claim...`
      );
    } catch {
      setPatientStatus('Could not reach backend server.');
    }
  };

  const handleRegisterPharmacy = (e) => {
    e.preventDefault();
    const trimmed = pharmacyId.trim();
    if (!trimmed) return;
    registeredPharmacyIdRef.current = trimmed;
    socket.emit('register_pharmacy', trimmed);
    setRegisteredId(trimmed);
    setClaimBanner(`Registered room pharmacy_${trimmed}`);
  };

  const handleClaimPing = async (pingId) => {
    if (!registeredId) {
      setClaimBanner('Register a Pharmacy ID first before claiming.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/pings/${pingId}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pharmacyId: registeredId })
      });
      const data = await res.json();

      if (res.status === 409) {
        setClaimBanner(data.message || 'Too late — another pharmacy already claimed this ping.');
        setIncomingPings((prev) => prev.filter((p) => p.pingId !== pingId));
        return;
      }

      if (!res.ok) {
        setClaimBanner(data.message || 'Could not claim ping.');
        return;
      }

      setClaimBanner(`Claimed ping ${pingId}`);
      setIncomingPings((prev) => prev.filter((p) => p.pingId !== pingId));
    } catch {
      setClaimBanner('Network error while claiming ping.');
    }
  };

  return (
    <main style={{ maxWidth: 820, margin: '2rem auto', fontFamily: 'system-ui, sans-serif' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 16,
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, textAlign: 'left' }}>
          <h1 style={{ margin: 0, lineHeight: 1.1, fontSize: '2.25rem' }}>StatMed</h1>
          <small style={{ opacity: 0.75, lineHeight: 1.4 }}>
            Socket ID: {socketId || 'connecting...'}
          </small>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={() => setRole('patient')} disabled={role === 'patient'}>
            Patient View
          </button>
          <button onClick={() => setRole('pharmacy')} disabled={role === 'pharmacy'}>
            Pharmacy View
          </button>
        </div>
      </header>

      <hr style={{ margin: '1.25rem 0' }} />

      {role === 'patient' ? (
        <section>
          <h2>Request Emergency Medicine</h2>
          <form onSubmit={handleSendPing} style={{ display: 'grid', gap: 12, maxWidth: 460 }}>
            <label>
              Medicine Name
              <input
                type="text"
                value={medicineName}
                onChange={(e) => setMedicineName(e.target.value)}
                required
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4 }}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label>
                Longitude
                <input
                  type="number"
                  step="any"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  required
                  style={{ display: 'block', width: '100%', padding: 8, marginTop: 4 }}
                />
              </label>
              <label>
                Latitude
                <input
                  type="number"
                  step="any"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  required
                  style={{ display: 'block', width: '100%', padding: 8, marginTop: 4 }}
                />
              </label>
            </div>

            <button type="submit" style={{ padding: '10px 14px', cursor: 'pointer' }}>
              Send Emergency Ping
            </button>
          </form>

          {patientStatus && (
            <p style={{ marginTop: 16 }}>
              <strong>Status:</strong> {patientStatus}
            </p>
          )}

          {activePing && !resolvedInfo && (
            <p style={{ opacity: 0.8, marginTop: 8 }}>
              Broadcasted to <strong>{activePing.pingedCount ?? 0}</strong> nearby pharmacy(ies) · Ping ID:{' '}
              <code>{activePing.pingId}</code>
            </p>
          )}

          {resolvedInfo && (
            <div
              className="resolved-card"
              style={{ marginTop: 16, padding: 12, border: '1px solid #16a34a', borderRadius: 6 }}
            >
              <h3 style={{ marginTop: 0 }}>Ping Resolved!</h3>
              <p>
                <strong>Medicine:</strong> {resolvedInfo.medicineName}
              </p>
              <p>
                <strong>Pharmacy:</strong> {resolvedInfo.pharmacy?.name || 'Nearby Pharmacy'}
              </p>
              {resolvedInfo.pharmacy?.address && (
                <p>
                  <strong>Address:</strong> {resolvedInfo.pharmacy.address}
                </p>
              )}
              {Array.isArray(resolvedInfo.pharmacy?.location?.coordinates) && (
                <p>
                  <strong>Coordinates:</strong>{' '}
                  {resolvedInfo.pharmacy.location.coordinates[0]},{' '}
                  {resolvedInfo.pharmacy.location.coordinates[1]}
                </p>
              )}
              <p className="muted">Ping ID: {resolvedInfo.pingId}</p>
            </div>
          )}
        </section>
      ) : (
        <section>
          <h2>Pharmacy Live Ping Dashboard</h2>
          <form onSubmit={handleRegisterPharmacy} style={{ display: 'flex', gap: 8, maxWidth: 520 }}>
            <input
              type="text"
              placeholder="Paste Pharmacy Mongo _id"
              value={pharmacyId}
              onChange={(e) => setPharmacyId(e.target.value)}
              style={{ flex: 1, padding: 8 }}
            />
            <button type="submit" style={{ padding: '8px 14px', cursor: 'pointer' }}>
              Join Room
            </button>
          </form>

          {claimBanner && (
            <p style={{ marginTop: 12 }}>
              <strong>Info:</strong> {claimBanner}
            </p>
          )}

          <h3 style={{ marginTop: 20 }}>Incoming Pings ({incomingPings.length})</h3>
          {incomingPings.length === 0 ? (
            <p>No active incoming pings right now.</p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {incomingPings.map((ping) => (
                <div
                  key={ping.pingId}
                  style={{
                    border: '1px solid #d1d5db',
                    borderRadius: 6,
                    padding: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div>
                      <strong>{ping.medicineName}</strong>
                    </div>
                    <small>Ping ID: {ping.pingId}</small>
                  </div>
                  <button
                    onClick={() => handleClaimPing(ping.pingId)}
                    style={{ padding: '8px 14px', cursor: 'pointer' }}
                  >
                    Claim Ping
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}