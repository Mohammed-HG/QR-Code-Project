import ErrorToast from './ErrorToast';
import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { usePreferences } from "./preferences";
import { Link } from "./navigation";
import Generator from "./Generator";
import QuickCodeEditor from "./QuickCodeEditor";

export default function SavedCodes() {
  const auth = useAuth(),
    { t } = usePreferences();
  const [quick,setQuick]=useState(null);
  const [codes, setCodes] = useState([]),
    [editing, setEditing] = useState(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(null);
  async function load() {
    setBusy(true);
    setError("");
    try {
      const result = await auth.api("/api/codes");
      setCodes(result.codes);
    } catch (err) {
      setError(t(err.message));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!auth?.user) return;
    let active = true;
    auth
      .api("/api/codes")
      .then((result) => {
        if (active) setCodes(result.codes);
      })
      .catch((err) => {
        if (active) setError(t(err.message));
      });
    return () => {
      active = false;
    };
  }, [auth?.user?.id]); // The account identity determines ownership of this view.
  if (auth?.loading) return <p role="status">{t("Loading account…")}</p>;
  if (!auth?.user)
    return (
      <section className="panel">
        <h1>{t("My codes")}</h1>
        <Link href="/login">{t("Sign in")}</Link>
      </section>
    );
  async function edit(id) {
    setBusy(true);
    setError("");
    try {
      setQuick(await auth.api("/api/codes/" + id));
    } catch (err) {
      setError(t(err.message));
    } finally {
      setBusy(false);
    }
  }
  async function remove(code) {
    setBusy(true);
    setError("");
    try {
      await auth.api("/api/codes/" + code.id + "/delete", {
        method: "POST",
        body: { revision: code.revision },
      });
      setConfirmDelete(null);
      await load();
    } catch (err) {
      setError(t(err.message));
    } finally {
      setBusy(false);
    }
  }
  async function download(code) {
    setBusy(true);
    setError("");
    try {
      const blob = await auth.api("/api/codes/" + code.id + "/render", {
        method: "POST",
      });
      const url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = "mhg-qr-" + code.id + ".png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(t(err.message));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="saved-codes">
      {quick&&<QuickCodeEditor key={quick.id} initialCode={quick} onClose={()=>setQuick(null)} onSaved={result=>setCodes(rows=>rows.map(row=>row.id===result.id?{...row,title:result.title,revision:result.revision,enabled:result.enabled}:row))} onFullEdit={result=>{setQuick(null);setEditing(result);}}/>}
      <div className="panel">
        <h1>{t("My codes")}</h1>
        <p>
          {t(
            "Save up to 50 codes. Dynamic links keep the same printed code when their destination changes.",
          )}
        </p>
        <Link href="/">{t("Create a QR code")}</Link>
        {editing && (
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setEditing(null);
              load();
            }}
          >
            {t("Back to my codes")}
          </button>
        )}
        {error && (
          <ErrorToast message={error}/>
        )}
      </div>
      {editing ? (
        <Generator key={editing.id} initialCode={editing} />
      ) : (
        <div className="code-list">
          {!codes.length && <p>{t("Your saved codes will appear here.")}</p>}
          {codes.map((code) => (
            <article className="panel code-card" key={code.id}>
              <h2>{code.title}</h2>
              <p>
                {t(code.dynamic ? "Dynamic link" : "Static code")} ·{" "}
                {t(code.enabled ? "Enabled" : "Disabled")}
              </p>
              <div className="code-actions">
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => edit(code.id)}
                >
                  {t("Edit code")}
                </button>
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => download(code)}
                >
                  {t("Download PNG")}
                </button>
                <button
                  className="text-button"
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDelete(code.id)}
                >
                  {t("Delete code")}
                </button>
              </div>
              {confirmDelete === code.id && (
                <div role="group" aria-label={t("Confirm deletion")}>
                  <p>
                    {t(
                      "Deleting a dynamic code permanently stops its printed link.",
                    )}
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(code)}
                  >
                    {t("Confirm deletion")}
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(null)}>
                    {t("Cancel")}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
