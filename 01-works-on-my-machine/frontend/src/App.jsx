import { useEffect, useState } from "react";

const SPRITE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";

async function api(path, options) {
  const res = await fetch(`/api${path}`, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `${res.status} ${res.statusText}`);
  }
  return res.status === 204 ? null : res.json();
}

export default function App() {
  const [pokemon, setPokemon] = useState(null);
  const [error, setError] = useState(null);

  async function load() {
    try {
      setPokemon(await api("/pokemon"));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function release(id) {
    try {
      await api(`/pokemon/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const connected = pokemon !== null && !error;

  return (
    <>
      <header>
        <div className="brand"><span className="logo">R</span>Team Rocket</div>
        <span className={`pill ${connected ? "up" : "down"}`}>
          <i />{connected ? "Connected" : pokemon === null && !error ? "Connecting" : "API error"}
        </span>
      </header>

      <main>
        {error && <div className="error">{error}</div>}

        <section className="panel">
          <h2>Roster</h2>
          <table>
            <thead>
              <tr><th>Pokémon</th><th>Trainer</th><th className="right">Level</th><th /></tr>
            </thead>
            <tbody>
              {(pokemon ?? []).map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="mon">
                      <img src={`${SPRITE}/${p.dex}.png`} alt="" loading="lazy"
                           onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
                      <div>
                        <div className="name">
                          {p.name} <span className="dex">#{String(p.dex).padStart(3, "0")}</span>
                        </div>
                        <div className="types">
                          {p.types.split("/").map((t) => (
                            <span key={t} className={`type type-${t.toLowerCase()}`}>{t}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="muted">{p.trainer}</td>
                  <td className="right"><span className="level">Lv. {p.level}</span></td>
                  <td className="right">
                    <button className="release" title={`Release ${p.name}`} onClick={() => release(p.id)}>
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <p className="motto">Prepare for trouble, and make it double.</p>
      </main>
    </>
  );
}
