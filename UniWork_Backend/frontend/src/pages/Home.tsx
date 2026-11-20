
import { Link } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, BarChart3, Bell,
  Code2, FileText, Layers, Menu, Play, Search,
  ShieldCheck, Sparkles, Users, Wallet, Zap
} from "lucide-react";

const metrics = [
  { value: "10K+", label: "Faol talabalar" },
  { value: "1.2K+", label: "Hamkor kompaniyalar" },
  { value: "95%", label: "Muvaffaqiyatli topshiriqlar" },
];

const projects = [
  { icon: Code2, title: "Landing page yaratish", company: "Nova Labs", skills: "React · API", budget: "$250", color: "violet" },
  { icon: Layers, title: "UI/UX dizayn", company: "Pixel Studio", skills: "Figma · UI/UX", budget: "$120", color: "blue" },
  { icon: BarChart3, title: "Ma’lumotlar tahlili", company: "Datawise", skills: "Python · SQL", budget: "$180", color: "green" },
];

export default function Home() {
  return (
    <main className="premium-home">
      <nav className="premium-nav">
        <Link to="/" className="premium-logo">
          <span><Zap size={22} fill="currentColor" /></span>
          UniWork
        </Link>

        <div className="premium-nav-links">
          <a href="#features">Imkoniyatlar</a>
          <a href="#how">Qanday ishlaydi?</a>
          <a href="#projects">Topshiriqlar</a>
        </div>

        <div className="premium-nav-actions">
          <Link to="/login" className="nav-login">Kirish</Link>
          <Link to="/register" className="nav-register">Bepul boshlash <ArrowRight size={15} /></Link>
        </div>
        <button className="mobile-menu" aria-label="Menyu"><Menu /></button>
      </nav>

      <section className="premium-hero">
        <div className="hero-glow glow-left" />
        <div className="hero-glow glow-right" />
        <div className="hero-grid-bg" />

        <div className="hero-badge">
          <Sparkles size={14} />
          Talabalar uchun yangi avlod platformasi
          <span className="badge-live">YANGI</span>
        </div>

        <h1>
          Kelajagingizni
          <br />
          <span className="premium-gradient">loyihalar bilan yarating.</span>
        </h1>

        <p className="premium-hero-description">
          Bilimingizni haqiqiy loyihalarda sinab ko‘ring.
          Kompaniyalar bilan ishlang, tajriba orttiring va
          karyerangizni bugundan boshlang.
        </p>

        <div className="premium-hero-actions">
          <Link to="/register" className="premium-button">
            Bepul boshlash <ArrowRight size={17} />
          </Link>
          <a href="#how" className="premium-button secondary-button">
            <Play size={15} fill="currentColor" /> Qanday ishlaydi?
          </a>
        </div>

        <div className="premium-metrics">
          {metrics.map((metric) => (
            <div className="metric-card" key={metric.label}>
              <strong>{metric.value}</strong>
              <span>{metric.label}</span>
            </div>
          ))}
        </div>

        <div className="preview-frame">
          <div className="preview-sidebar">
            <Link to="/" className="preview-mini-logo"><Zap size={18} fill="currentColor" /> UniWork</Link>
            <div className="preview-side-active"><BarChart3 size={16} /> Dashboard</div>
            <div className="preview-side-item"><Layers size={16} /> Topshiriqlar</div>
            <div className="preview-side-item"><FileText size={16} /> Arizalarim</div>
            <div className="preview-side-item"><Wallet size={16} /> Daromad</div>
            <div className="preview-side-item"><Users size={16} /> Portfolio</div>
            <div className="preview-side-bottom"><ShieldCheck size={15} /> Profil himoyalangan</div>
          </div>

          <div className="preview-content">
            <div className="preview-topbar">
              <div className="preview-search"><Search size={14} /> Topshiriq qidirish...</div>
              <Bell size={17} />
              <span className="preview-avatar">J</span>
            </div>

            <div className="preview-greeting">
              <div><small>SHAXSIY KABINET</small><h2>Salom, Javlonbek! 👋</h2><p>Bugun yangi imkoniyatlarni kashf eting.</p></div>
              <span className="preview-status"><i /> Tizim faol</span>
            </div>

            <div className="preview-stats">
              <div><span className="preview-stat-icon purple"><Layers size={16} /></span><small>Topshiriqlar</small><strong>24</strong><em>+12% bu oy</em></div>
              <div><span className="preview-stat-icon blue"><Users size={16} /></span><small>Hamkorlar</small><strong>128</strong><em>Yangi loyihalar</em></div>
              <div><span className="preview-stat-icon green"><Wallet size={16} /></span><small>Daromad</small><strong>$320</strong><em>+18% bu oy</em></div>
            </div>

            <div className="preview-lower">
              <div className="preview-projects">
                <div className="preview-heading"><strong>Siz uchun topshiriqlar</strong><span>Namunaviy ko‘rinish</span></div>
                {projects.map((project) => {
                  const Icon = project.icon;
                  return (
                    <div className="preview-project" key={project.title}>
                      <span className={`preview-project-icon ${project.color}`}><Icon size={17} /></span>
                      <div><strong>{project.title}</strong><small>{project.company} · {project.skills}</small></div>
                      <b>{project.budget}</b>
                    </div>
                  );
                })}
              </div>

              <div className="preview-ai">
                <span className="ai-orb"><Sparkles size={30} /></span>
                <small>INTELLEKTUAL TAVSIYA</small>
                <h3>AI Matching</h3>
                <p>Ko‘nikmalaringizga mos imkoniyatlarni toping.</p>
                <div className="ai-progress"><span /></div>
                <strong>92% moslik</strong>
                <Link to="/register">Boshlash <ArrowUpRight size={14} /></Link>
              </div>
            </div>
          </div>
        </div>

        <div className="preview-caption"><ShieldCheck size={15} /> Barcha imkoniyatlar bitta platformada</div>
      </section>

      <section className="premium-features" id="features">
        <div className="premium-section-heading">
          <span>NEGA UNIWORK?</span>
          <h2>Oddiy imkoniyatlardan <b>katta natijalargacha.</b></h2>
          <p>O‘rganing, tajriba orttiring va professional rivojlaning.</p>
        </div>
        <div className="premium-feature-grid">
          <article><span className="feature-icon purple"><Code2 /></span><h3>Haqiqiy loyihalar</h3><p>O‘z bilimlaringizni amaliy vazifalarda sinab ko‘ring va tajribangizni oshiring.</p><Link to="/register">Boshlash <ArrowRight size={15} /></Link></article>
          <article><span className="feature-icon blue"><Sparkles /></span><h3>AI Matching</h3><p>Ko‘nikmalaringizga mos topshiriqlarni topish va yangi imkoniyatlarni kashf etish.</p><Link to="/register">Imkoniyatlarni ko‘rish <ArrowRight size={15} /></Link></article>
          <article><span className="feature-icon green"><BarChart3 /></span><h3>Portfolio va o‘sish</h3><p>Bajargan ishlaringizni namoyish qiling va professional obro‘yingizni rivojlantiring.</p><Link to="/register">Portfolio yaratish <ArrowRight size={15} /></Link></article>
        </div>
      </section>

      <section className="premium-how" id="how">
        <div className="premium-section-heading">
          <span>TO‘RT ODDIY QADAM</span>
          <h2>G‘oyadan <b>natijagacha.</b></h2>
        </div>
        <div className="premium-steps">
          <article><span>01</span><h3>Hisob yarating</h3><p>Talaba yoki kompaniya sifatida ro‘yxatdan o‘ting.</p></article>
          <article><span>02</span><h3>Imkoniyatni toping</h3><p>Ko‘nikmalaringizga mos topshiriqlarni tanlang.</p></article>
          <article><span>03</span><h3>Loyihani bajaring</h3><p>Amaliy tajriba orttiring va natijani taqdim eting.</p></article>
          <article><span>04</span><h3>Rivojlaning</h3><p>Portfolioingizni boyiting va yangi maqsadlarga intiling.</p></article>
        </div>
      </section>

      <section className="premium-final-cta" id="projects">
        <div><span>KEYINGI QADAMINGIZ BUGUN</span><h2>Imkoniyatingizni ro‘yobga chiqaring.</h2><p>UniWork bilan haqiqiy tajribani bugundan boshlang.</p></div>
        <Link to="/register" className="premium-button">Hisob yaratish <ArrowRight size={17} /></Link>
      </section>

      <footer className="premium-footer">
        <Link to="/" className="premium-logo"><span><Zap size={20} fill="currentColor" /></span> UniWork</Link>
        <p>Talabalar va kompaniyalar birlashadigan platforma.</p>
        <small>© 2026 UniWork</small>
      </footer>
    </main>
  );
}
