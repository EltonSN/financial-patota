/** Rodapé de direitos autorais (© + marca + autoria). */
export default function Footer({ className = '' }) {
  return (
    <footer translate="no" className={`text-center text-xs leading-relaxed text-slate-500 ${className}`}>
      <p>© {new Date().getFullYear()} PatotaFin · v2.1</p>
      <p>
        from <span className="font-semibold text-slate-400">PatotaTech</span> · Autor: <span className="font-semibold text-slate-400">Elton</span>
      </p>
    </footer>
  );
}
