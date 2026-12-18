/** Плейсхолдери-скелетони: повторюють форму контенту, щоб сторінка не «стрибала» після завантаження */
export const Sk = ({ w = '100%', h = 14, r }: { w?: number | string; h?: number | string; r?: number | string }) =>
  <span className="sk" style={{ width: w, height: h, borderRadius: r }} />;

export const CardsSkeleton = ({ n = 6 }: { n?: number }) => (
  <div className="grid" aria-busy="true">
    {Array.from({ length: n }, (_, i) => (
      <div className="card sc" key={i}>
        <div className="row"><Sk w={48} h={48} /><div className="grow col" style={{ gap: 6 }}><Sk w="55%" h={16} /><Sk w="75%" h={12} /></div><Sk w={44} h={30} /></div>
        <Sk h={12} /><Sk h={6} /><Sk w="60%" h={11} />
      </div>
    ))}
  </div>
);

export const ProfileSkeleton = () => (
  <div className="pg" aria-busy="true"><div className="page">
    <Sk h={110} />
    <div className="head"><Sk w={96} h={96} r="50%" /><Sk w={180} h={30} /><Sk w={120} h={14} /><Sk w={260} h={14} /></div>
    <div className="col" style={{ marginTop: 24 }}><Sk h={92} /><div className="fun"><Sk h={86} /><Sk h={86} /><Sk h={86} /></div><Sk h={98} /><Sk h={98} /><Sk h={220} /></div>
  </div></div>
);

export const RowsSkeleton = ({ n = 4, h = 44 }: { n?: number; h?: number }) => (
  <div className="col" aria-busy="true">{Array.from({ length: n }, (_, i) => <Sk key={i} h={h} />)}</div>
);

export const CabinetSkeleton = () => (
  <div className="wrap" aria-busy="true">
    <div className="cabhead"><Sk w={48} h={48} /><div className="grow col" style={{ gap: 6 }}><Sk w={70} h={11} /><Sk w={200} h={22} /></div></div>
    <Sk h={42} /><div style={{ height: 14 }} />
    <div className="kpis">{[0, 1, 2, 3].map((i) => <div key={i}><Sk w="70%" h={11} /><Sk w="50%" h={22} /></div>)}</div>
    <div className="grid2"><Sk h={240} /><Sk h={240} /></div>
  </div>
);
