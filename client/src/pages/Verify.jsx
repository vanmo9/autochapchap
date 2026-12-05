import { useEffect, useRef, useState } from 'react';
import { api } from '../api';

const API_URL = 'http://localhost:5000/api';
const TYPES = [
  { key: 'national_id', label: 'National ID' },
  { key: 'driving_licence', label: 'Driving licence' }
];
const OVERALL = {
  not_uploaded: 'Not uploaded',
  pending: 'Pending review',
  verified: 'Verified',
  rejected: 'Rejected'
};
const DOC_STATUS = { pending: 'Pending review', approved: 'Approved', rejected: 'Rejected' };

async function sendDocument(documentType, file) {
  const fd = new FormData();
  fd.append('documentType', documentType);
  fd.append('file', file);
  const res = await fetch(`${API_URL}/documents`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    body: fd
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Upload failed');
  return data;
}

function UploadCard({ type, doc, onDone }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!file) return setError('Please choose a file first');
    setBusy(true);
    try {
      await sendDocument(type.key, file);
      setFile(null);
      setResetKey((k) => k + 1);
      await onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card doc-card">
      <h3>{type.label}</h3>
      <p>
        Status:{' '}
        <span className="badge">{doc ? DOC_STATUS[doc.status] : 'Not uploaded'}</span>
      </p>
      {doc?.status === 'rejected' && (
        <p className="error">Rejected: {doc.rejectionReason}. Please upload a clearer copy.</p>
      )}
      {doc?.status === 'approved' ? (
        <p className="muted">This document has been approved.</p>
      ) : (
        <form onSubmit={submit}>
          <input
            key={resetKey}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            onChange={(e) => setFile(e.target.files[0] || null)}
          />
          <p className="muted">JPG, PNG or PDF, up to 5 MB.</p>
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={busy}>
            {busy ? 'Uploading...' : doc ? 'Replace and resubmit' : 'Upload'}
          </button>
        </form>
      )}
    </div>
  );
}

function SelfieCard({ doc, onDone }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [shot, setShot] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function stopTracks() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  // switch the camera off if the person leaves the page
  useEffect(() => () => stopTracks(), []);

  // connect the camera stream to the video element once it is on screen
  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOn]);

  async function startCamera() {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      setCameraOn(true);
    } catch {
      setError('Could not open the camera. Allow camera access in your browser and try again.');
    }
  }

  function cancelCamera() {
    stopTracks();
    setCameraOn(false);
  }

  function capture() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const scale = Math.min(1, 960 / v.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return setError('Could not take the photo. Please try again.');
      if (shot) URL.revokeObjectURL(shot.url);
      setShot({ blob, url: URL.createObjectURL(blob) });
      stopTracks();
      setCameraOn(false);
    }, 'image/jpeg', 0.9);
  }

  function retake() {
    if (shot) URL.revokeObjectURL(shot.url);
    setShot(null);
    startCamera();
  }

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await sendDocument('selfie', new File([shot.blob], 'selfie.jpg', { type: 'image/jpeg' }));
      URL.revokeObjectURL(shot.url);
      setShot(null);
      await onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card doc-card">
      <h3>Live selfie</h3>
      <p>
        Status:{' '}
        <span className="badge">{doc ? DOC_STATUS[doc.status] : 'Not uploaded'}</span>
      </p>
      {doc?.status === 'rejected' && (
        <p className="error">Rejected: {doc.rejectionReason}. Please take a new selfie.</p>
      )}
      {doc?.status === 'approved' ? (
        <p className="muted">Your selfie has been approved.</p>
      ) : (
        <>
          <p className="muted">
            Take a photo of your face now, holding your national ID next to it. We compare it with your ID photo.
            Use good light and make sure your face and the ID are both clear.
          </p>
          {error && <p className="error">{error}</p>}

          {cameraOn && (
            <>
              <video ref={videoRef} autoPlay playsInline muted className="selfie-video" />
              <div className="actions" style={{ marginTop: 12 }}>
                <button type="button" onClick={capture}>Take photo</button>
                <button type="button" className="secondary" onClick={cancelCamera}>Cancel</button>
              </div>
            </>
          )}

          {!cameraOn && shot && (
            <>
              <img src={shot.url} alt="Your selfie" className="selfie-preview" />
              <div className="actions" style={{ marginTop: 12 }}>
                <button type="button" onClick={submit} disabled={busy}>
                  {busy ? 'Uploading...' : 'Submit selfie'}
                </button>
                <button type="button" className="secondary" onClick={retake} disabled={busy}>Retake</button>
              </div>
            </>
          )}

          {!cameraOn && !shot && (
            <button type="button" onClick={startCamera}>
              {doc ? 'Retake selfie' : 'Open camera'}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export default function Verify() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  async function load() {
    try {
      setData(await api('/documents/mine'));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, []);

  return (
    <div className="container">
      <h1>Verify your identity</h1>
      <p className="muted">
        Upload clear photos of your national ID and driving licence, then take a live selfie.
        An Admin reviews them, and you can only request or list cars once all three are approved.
      </p>
      {error && <p className="error">{error}</p>}
      {!data && !error && <p>Loading...</p>}
      {data && (
        <>
          <p>
            Overall status: <span className="badge">{OVERALL[data.verificationStatus]}</span>
          </p>
          <div className="doc-grid">
            {TYPES.map((t) => (
              <UploadCard
                key={t.key}
                type={t}
                doc={data.documents.find((d) => d.documentType === t.key)}
                onDone={load}
              />
            ))}
            <SelfieCard
              doc={data.documents.find((d) => d.documentType === 'selfie')}
              onDone={load}
            />
          </div>
        </>
      )}
    </div>
  );
}