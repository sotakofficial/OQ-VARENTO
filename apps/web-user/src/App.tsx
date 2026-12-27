import React, { useEffect, useState } from "react";
import EmployeesStudio from "./components/EmployeesStudio";
import GrowthAndFactoryStudio from "./components/GrowthAndFactoryStudio";

type Message = { id: string; role: "assistant" | "user"; text: string };
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    { id: "welcome", role: "assistant", text: "أهلًا بك في مساحتك الشخصية. أقدر أساعدك في ترتيب الفكرة وتجهيز مسودة محتوى. الأدوات الخارجية والصوت والنشر الحي غير موصولة في هذه النسخة." }
  ]);
  const [message, setMessage] = useState("");
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<"video" | "employees">("video");
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const handleInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPrompt); };
    const handleInstalled = () => { setInstalled(true); setInstallPrompt(null); };
    window.addEventListener("beforeinstallprompt", handleInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstallPrompt(null);
  }

  function sendMessage() {
    const value = message.trim();
    if (!value) return;
    const now = Date.now();
    setMessages((items) => [...items,
      { id: "user-" + now, role: "user", text: value },
      { id: "assistant-" + now, role: "assistant", text: "استلمت طلبك. هذه استجابة محلية تجريبية؛ لم يتم إرسال رسالتك إلى مزود ذكاء اصطناعي أو خدمة خارجية. يمكنك فتح الاستوديو لتحويل الفكرة إلى مسودة قابلة للتعديل." }
    ]);
    setMessage("");
  }

  return <main className="app-shell">
    <header className="topbar">
      <div><div className="brand">OQ VARENTO</div><div className="muted">مساحتك الشخصية</div></div>
      <div className="header-actions">
        <span className="state">sandbox_mock</span>
        {installPrompt && <button className="quiet-button" onClick={installApp}>تثبيت التطبيق</button>}
        {installed && <span className="muted">تم التثبيت</span>}
      </div>
    </header>

    <section className="conversation" aria-label="المحادثة">
      <div className="intro">
        <h1>مديرك الشخصي</h1>
        <p>فكرة واضحة، خطة بسيطة، ومساحة إنتاج تظهر وقت ما تحتاجها.</p>
      </div>
      {messages.map((item) => <article key={item.id} className={item.role === "user" ? "message user-message" : "message assistant-message"}>
        <p>{item.text}</p>
      </article>)}
      <div className="follow-up">
        <button className="quiet-button" onClick={() => setStudioOpen(true)}>افتح استوديو الإنتاج</button>
      </div>
    </section>

    <form className="composer" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
      <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="اكتب فكرتك أو طلبك..." aria-label="رسالتك" />
      <button type="submit" className="send-button" disabled={!message.trim()}>إرسال</button>
    </form>

    <nav className="bottom-nav" aria-label="التنقل">
      <button className="nav-active" aria-current="page"><span>✦</span><span>المدير</span></button>
      <button onClick={() => setStudioOpen(true)}><span>▤</span><span>الاستوديو</span></button>
    </nav>

    {studioOpen && <div className="sheet-backdrop" role="presentation" onClick={() => setStudioOpen(false)}>
      <section className="studio-sheet" role="dialog" aria-modal="true" aria-labelledby="studio-title" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-header">
          <div><h2 id="studio-title">استوديو الإنتاج</h2><p className="muted">يظهر عند الطلب فقط لتبقى المحادثة خفيفة.</p></div>
          <button className="quiet-button" onClick={() => setStudioOpen(false)}>إغلاق</button>
        </div>
        <div className="studio-tabs">
          <button className={studioTab === "video" ? "selected" : ""} onClick={() => setStudioTab("video")}>الفيديو والقنوات</button>
          <button className={studioTab === "employees" ? "selected" : ""} onClick={() => setStudioTab("employees")}>الموظفون والذاكرة</button>
        </div>
        <div className="studio-content">
          {studioTab === "video" ? <GrowthAndFactoryStudio /> : <EmployeesStudio />}
        </div>
      </section>
    </div>}
  </main>;
}
