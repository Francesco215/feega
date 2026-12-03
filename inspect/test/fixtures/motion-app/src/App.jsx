export function App() {
  return (
    <main className="flex flex-col items-start gap-6 p-10">
      <h1 className="text-4xl font-medium">Motion fixture</h1>
      <span className="badge">New</span>
      <button className="btn" type="button">Hover me</button>
      <div className="size-12 rounded-full bg-indigo-500 animate-pulse"></div>
      <a className="rounded-md bg-slate-900 px-4 py-2 text-white transition duration-300 delay-100 ease-out hover:bg-indigo-600" href="#go">Tailwind transition</a>
    </main>
  );
}
