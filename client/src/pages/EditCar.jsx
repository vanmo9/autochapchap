import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, uploadPhotos, photoUrl } from '../api';
import { confirmAction } from '../confirm';

const MAX_PHOTOS = 5;

export default function EditCar() {
  const { id } = useParams();
  const [car, setCar] = useState(null);
  const [form, setForm] = useState({ dailyPrice: '', location: '', description: '' });
  const [files, setFiles] = useState([]);
  const [fileKey, setFileKey] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function loadCar() {
    const c = await api(`/vehicles/${id}`);
    setCar(c);
    setForm({ dailyPrice: c.dailyPrice, location: c.location, description: c.description || '' });
  }

  useEffect(() => { loadCar().catch((err) => setError(err.message)); }, [id]);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function saveDetails(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const updated = await api(`/vehicles/${id}`, {
        method: 'PUT',
        body: { dailyPrice: Number(form.dailyPrice), location: form.location, description: form.description }
      });
      setCar(updated);
      setNotice('Changes saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function removePhoto(photo) {
    if (!(await confirmAction({ title: 'Remove this photo?', message: 'It will be taken off this listing.', confirmLabel: 'Remove photo', danger: true }))) return;
    setError('');
    setNotice('');
    try {
      setCar(await api(`/vehicles/${id}/photos`, { method: 'DELETE', body: { photo } }));
    } catch (err) {
      setError(err.message);
    }
  }

  function pickFiles(e) {
    const chosen = Array.from(e.target.files);
    setNotice('');
    if (car.photos.length + chosen.length > MAX_PHOTOS) {
      setError(`A car can have at most ${MAX_PHOTOS} photos. You can add ${MAX_PHOTOS - car.photos.length} more.`);
      e.target.value = '';
      return setFiles([]);
    }
    if (chosen.some((f) => f.size > 5 * 1024 * 1024)) {
      setError('Each photo must be 5 MB or smaller');
      e.target.value = '';
      return setFiles([]);
    }
    setError('');
    setFiles(chosen);
  }

  async function addPhotos() {
    if (files.length === 0) return;
    setError('');
    setNotice('');
    setUploading(true);
    try {
      await uploadPhotos(id, files);
      setFiles([]);
      setFileKey((k) => k + 1);
      await loadCar();
      setNotice('Photos added.');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  if (!car) {
    return <div className="container">{error ? <p className="error">{error}</p> : <p>Loading...</p>}</div>;
  }

  return (
    <div className="container">
      <Link to="/host" className="back-link">&larr; Back to dashboard</Link>
      <h1>Edit {car.make} {car.model} ({car.year})</h1>
      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}

      <div className="card" style={{ maxWidth: 640, marginTop: 16 }}>
        <h3>Photos ({car.photos.length} of {MAX_PHOTOS})</h3>
        {car.photos.length === 0 ? (
          <p className="muted">This car has no photos yet. Listings with photos get far more requests.</p>
        ) : (
          <div className="photo-tiles">
            {car.photos.map((p) => (
              <div key={p} className="photo-tile">
                <img src={photoUrl(p)} alt="" />
                <button type="button" onClick={() => removePhoto(p)}>Remove</button>
              </div>
            ))}
          </div>
        )}
        {car.photos.length < MAX_PHOTOS && (
          <>
            <label>Add photos (JPG, PNG or WEBP, 5 MB each)</label>
            <input key={fileKey} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={pickFiles} />
            {files.length > 0 && (
              <button type="button" onClick={addPhotos} disabled={uploading} style={{ marginTop: 12 }}>
                {uploading ? 'Uploading...' : `Upload ${files.length} photo${files.length === 1 ? '' : 's'}`}
              </button>
            )}
          </>
        )}
      </div>

      <form onSubmit={saveDetails} className="card" style={{ maxWidth: 640, marginTop: 24 }}>
        <h3>Details</h3>
        <div className="two-col">
          <div>
            <label>Daily price (KES)</label>
            <input type="number" min="1" value={form.dailyPrice} onChange={update('dailyPrice')} required />
          </div>
          <div>
            <label>Location</label>
            <input value={form.location} onChange={update('location')} required />
          </div>
        </div>
        <label>Description</label>
        <textarea rows="4" value={form.description} onChange={update('description')} />
        <button type="submit" disabled={saving} style={{ marginTop: 20 }}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </form>
    </div>
  );
}