import React, { useState, useEffect, useMemo } from 'react';
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { Link } from './components/LocalizedLink';
import Header from './components/Header';
import Home from './pages/Home';
import CourseDetail from './pages/CourseDetail';
import QuizPage from './pages/QuizPage';
import Admin from './pages/Admin';
import KidsHub from './pages/KidsHub';
import SentenceBuilder from './pages/SentenceBuilder';
import WordDetective from './pages/WordDetective';
import TrueFalseGame from './pages/TrueFalseGame';
import ArticleMatchGame from './pages/ArticleMatchGame';
import VoiceSpeakGame from './pages/VoiceSpeakGame';
import MysteryWordGame from './pages/MysteryWordGame';
import MysteryWordList from './pages/MysteryWordList';
import FAQ from './pages/FAQ';
import Contact from './pages/Contact';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import Cookies from './pages/Cookies';
import NotFound from './pages/NotFound';
import Login from './pages/Login';
import Register from './pages/Register';
import ScrollToTop from './components/ScrollToTop';
import SEOHead from './components/SEOHead';
import GamePage from './components/GamePage';
import LessonTopic from './pages/LessonTopic';
import CookieConsent from './components/CookieConsent';
import { openCookieSettings } from './lib/analytics';
import { anpc } from './lib/legalEntity';
import { supabase } from './lib/supabaseClient';
import { lessonTopics } from './data/lessonTopics';
import { CATEGORIES as MYSTERY_CATEGORIES, listPath as mysteryListPath } from './lib/mysteryWord';
import { CATEGORY_PATHS, categoryPath, topicPath, langFromPath, localizePath } from './lib/seoRoutes';
import { useInitialData } from './lib/initialData';

const ADMIN_EMAILS = ['bernad.beatrice23@gmail.com', 'bernad.beatrice23@gamil.com', 'cristian.balasa@gmail.com', 'balancionchrys13@gmail.com']; // Add your email here too

// Vechile adrese /course/<categorie> → noile adrese (pe server o fac redirect-urile 301 din vercel.json).
function LegacyCourseRedirect({ lang }) {
  const { categoryId } = useParams();
  if (!CATEGORY_PATHS[categoryId]) return <NotFound lang={lang} />;
  return <Navigate replace to={localizePath(categoryPath(categoryId), lang)} />;
}

function App() {
  const location = useLocation();
  // Limba vine din URL: /hu/... = maghiară, restul = română.
  const lang = langFromPath(location.pathname);
  const initialData = useInitialData();
  const [materials, setMaterials] = useState(() => initialData.materials || []);
  const [activeCategory, setActiveCategory] = useState('gymnasium_curriculum');
  const [user, setUser] = useState(null);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const isAdmin = user && ADMIN_EMAILS.includes(user.email);
  const hasAccess = isSubscribed || isAdmin;

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setUser(session.user);
        fetchProfile(session.user);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setUser(session.user);
        fetchProfile(session.user);
      } else {
        setUser(null);
        setIsSubscribed(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (currentUser) => {
    if (!currentUser) return;

    // Admin email check (instant access)
    if (ADMIN_EMAILS.includes(currentUser.email)) {
      setIsSubscribed(true);
      return;
    }

    const { data } = await supabase
      .from('profiles')
      .select('subscription_status')
      .eq('id', currentUser.id)
      .single();

    if (data) {
      setIsSubscribed(data.subscription_status === 'active');
    }
  };

  const t = {
    RO: {
      digitalShop: "Magazin Digital",
      titleMain: "Materiale create cu pasiune de",
      titleSpan: "Beatrice.",
      subtitle: "Nu sunt o agenție, sunt mentorul tău. Toate fișele sunt create personal de mine pentru a transforma regulile complicate de gramatică în pași simpli și logici.",
      success: "Reușită",
      workingOn: "Momentan lucrez la acestea...",
      comingSoon: "Urmează să adaug materiale noi foarte curând!",
      seeAvailable: "Vezi ce avem disponibil",
      footerDesc: "Educația modernă prin logică și pasiune. Suntem alături de tine în fiecare pas spre succesul tău academic.",
      quickLinks: "Link-uri Rapide",
      nav_adults: "Comunicare Adulți",
      nav_gym: "Materie V-VIII",
      nav_exam: "Evaluare Națională",
      nav_practice: "Exersează",
      nav_kids: "Jocuri pentru copii",
      support: "Suport",
      faq: "Întrebări Frecvente",
      contact: "Contact Facilitat",
      rights: "Toate drepturile rezervate.",
      motto: "REZULTATE PRIN LOGICĂ.",
      viewAll: "Vezi Toate Materialele",
      latestMaterials: "Cele mai noi lecții",
      teacherLabel: "Mentor Dedicat",
      searchPlaceholder: "Caută o lecție (ex: verbul, pronumele...)",
      noResultsSearch: "Nu am găsit nicio lecție cu acest nume.",
      allCategories: "Toate Categoriile",
      terms: "Termeni și Condiții",
      privacy: "Politica de Confidențialitate",
      contactPage: "Contact",
      cookies: "Politica de Cookies",
      cookieSettings: "Setări cookies",
      consumerProtection: "Protecția consumatorului"
    },
    HU: {
      digitalShop: "Digitális Bolt",
      titleMain: "Szenvedéllyel készítette",
      titleSpan: "Beatrice.",
      subtitle: "Nem ügynökség vagyok, hanem a mentorod. Minden anyagot személyesen készítek, hogy a bonyolult nyelvtant egyszerű, logikus lépésekre bontsam.",
      success: "Siker",
      workingOn: "Jelenleg ezen dolgozom...",
      comingSoon: "Hamarosan új anyagokkal jelentkezem!",
      seeAvailable: "Elérhető anyagok",
      footerDesc: "Modern oktatás logikával és szenvedéllyel. Minden lépésnél támogatunk a tanulmányi sikereid felé.",
      quickLinks: "Gyors Linkek",
      nav_adults: "Felnőtt Kommunikáció",
      nav_gym: "Tananyag V-VIII",
      nav_exam: "Nemzeti Értékelő",
      nav_practice: "Gyakorlat",
      nav_kids: "Játékok gyerekeknek",
      support: "Támogatás",
      faq: "Gyakori Kérdések",
      contact: "Kapcsolat",
      rights: "Minden jog fenntartva.",
      motto: "EREDMÉNYEK LOGIKÁVAL.",
      viewAll: "Összes anyag megtekintése",
      latestMaterials: "Legújabb leckék",
      teacherLabel: "Elkötelezett Mentor",
      searchPlaceholder: "Keress egy leckét (pl: ige, névmás...)",
      noResultsSearch: "Nem találtunk ilyen nevű leckét.",
      allCategories: "Minden Kategória",
      terms: "Felhasználási Feltételek",
      privacy: "Adatvédelmi Irányelvek",
      contactPage: "Kapcsolat",
      cookies: "Süti Szabályzat",
      cookieSettings: "Süti beállítások",
      consumerProtection: "Fogyasztóvédelem"
    }
  };

  const currentT = t[lang];

  const fetchMaterials = async () => {
    const { data, error } = await supabase
      .from('materials')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setMaterials(data);
    }
  };

  useEffect(() => {
    fetchMaterials();

    // Listener for materials changes
    const materialsChannel = supabase
      .channel('materials_changes')
      .on('postgres_changes',
        { event: '*', table: 'materials', schema: 'public' },
        () => {
          fetchMaterials();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(materialsChannel);
    };
  }, []);

  // Listen for real-time profile updates (e.g. subscription activation)
  useEffect(() => {
    if (!user) return;

    const profileChannel = supabase
      .channel(`profile_changes_${user.id}`)
      .on('postgres_changes',
        {
          event: 'UPDATE',
          table: 'profiles',
          schema: 'public',
          filter: `id=eq.${user.id}`
        },
        (payload) => {
          if (payload.new) {
            setIsSubscribed(payload.new.subscription_status === 'active' || isAdmin);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(profileChannel);
    };
  }, [user, isAdmin]);

  // Calculat sincron (nu în useEffect), ca pagina pre-randată să conțină deja lista.
  const filteredMaterials = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return materials.filter(item =>
      item.category === activeCategory && (item.title || '').toLowerCase().includes(query)
    );
  }, [materials, activeCategory, searchQuery]);

  // Aceleași pagini sub "/" (română) și sub "/hu" (maghiară).
  const pageRoutes = (
    <>
      <Route index element={
        <Home
          lang={lang}
          user={user}
          currentT={currentT}
          activeCategory={activeCategory}
          setActiveCategory={setActiveCategory}
          filteredMaterials={filteredMaterials}
          isSubscribed={hasAccess}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
        />
      } />

      {Object.entries(CATEGORY_PATHS).map(([categoryId, path]) => (
        <Route key={categoryId} path={path.slice(1)} element={
          <CourseDetail
            key={categoryId}
            categoryId={categoryId}
            lang={lang}
            isSubscribed={hasAccess}
            user={user}
            materials={materials}
          />
        } />
      ))}

      {lessonTopics.map((topic) => (
        <Route key={topic.slug} path={topicPath(topic).slice(1)} element={
          <LessonTopic topic={topic} lang={lang} isSubscribed={hasAccess} materials={materials} />
        } />
      ))}

      <Route path="course/:categoryId" element={<LegacyCourseRedirect lang={lang} />} />

      <Route path="quiz/:lessonId" element={
        <QuizPage lang={lang} />
      } />

      <Route path="copii" element={
        <KidsHub lang={lang} isSubscribed={hasAccess} />
      } />

      <Route path="copii/propozitii" element={
        <GamePage gameId="propozitii" lang={lang}><SentenceBuilder lang={lang} /></GamePage>
      } />

      <Route path="copii/intrusul" element={
        <GamePage gameId="intrusul" lang={lang}><WordDetective lang={lang} /></GamePage>
      } />

      <Route path="copii/adevarat-fals" element={
        <GamePage gameId="adevarat-fals" lang={lang}><TrueFalseGame lang={lang} /></GamePage>
      } />

      <Route path="copii/vorbeste" element={
        <GamePage gameId="vorbeste" lang={lang}><VoiceSpeakGame lang={lang} /></GamePage>
      } />

      <Route path="copii/articole" element={
        <GamePage gameId="articole" lang={lang}><ArticleMatchGame lang={lang} /></GamePage>
      } />

      <Route path="copii/cuvantul-misterios" element={
        <GamePage gameId="cuvantul-misterios" lang={lang}><MysteryWordGame lang={lang} /></GamePage>
      } />

      {MYSTERY_CATEGORIES.map((category) => (
        <Route key={category.id} path={mysteryListPath(category).slice(1)} element={
          <MysteryWordList key={category.id} categoryId={category.id} lang={lang} />
        } />
      ))}

      <Route path="intrebari-frecvente" element={
        <FAQ lang={lang} />
      } />

      <Route path="contact" element={
        <Contact lang={lang} />
      } />

      <Route path="termeni" element={
        <Terms lang={lang} />
      } />

      <Route path="confidentialitate" element={
        <Privacy lang={lang} />
      } />

      <Route path="cookies" element={
        <Cookies />
      } />

      <Route path="login" element={
        <Login lang={lang} />
      } />

      <Route path="register" element={
        <Register lang={lang} />
      } />

      <Route path="*" element={
        <NotFound lang={lang} />
      } />
    </>
  );

  return (
    <>
      <ScrollToTop />
      <SEOHead materials={materials} />
      <div className="min-h-screen bg-[#fafbfc] font-sans text-gray-900 selection:bg-brand-100 selection:text-brand-900 scroll-smooth flex flex-col">
        <Header lang={lang} user={user} />

        <Routes>
          <Route path="/hu">{pageRoutes}</Route>
          <Route path="/">
            {pageRoutes}
            <Route path="admin" element={<Admin user={user} />} />
          </Route>
        </Routes>

        <footer id="contact" className="print:hidden bg-gray-900 text-white pt-24 pb-12 mt-auto rounded-t-[4rem]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-y-16 gap-x-8 lg:gap-x-12 mb-20">
              <div className="sm:col-span-2 lg:col-span-2">
                <Link
                  to="/"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="flex items-center gap-3 group cursor-pointer shrink-0 lg:mr-10 mb-8"
                >
                  <div className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center shrink-0">
                    {/* Romania Tricolor Ring */}
                    <div className="absolute inset-0 rounded-xl bg-gradient-to-tr from-[#002B7F] via-[#FCD116] to-[#CE1126] p-[2px] rotate-6 group-hover:rotate-0 transition-transform duration-500 shadow-lg">
                      <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center">
                        <span className="text-gray-900 font-black text-lg sm:text-xl tracking-tighter">VR</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col whitespace-nowrap">
                    <span className="text-base sm:text-xl font-black text-white tracking-tighter leading-none flex items-center gap-0.5">
                      Vorbim-<span className="inline-flex">
                        <span className="text-[#3b82f6]">Rom</span>
                        <span className="text-[#fbbf24]">ane</span>
                        <span className="text-[#ef4444]">ste</span>
                      </span>
                      <span className="text-brand-500">.ro</span>
                    </span>
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] leading-none mt-1 opacity-80">
                      Meditații & Resurse Logice
                    </span>
                  </div>
                </Link>
                <p className="text-gray-400 text-lg leading-relaxed max-w-sm mb-8 font-medium">
                  {currentT.footerDesc}
                </p>
              </div>

              <div>
                <h4 className="text-sm font-black uppercase tracking-widest text-brand-500 mb-8 border-l-2 border-brand-600 pl-4">{currentT.quickLinks}</h4>
                <ul className="space-y-4">
                  <li><Link to="/comunicare-adulti" className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.nav_adults}</Link></li>
                  <li><Link to="/materie-gimnaziu" className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.nav_gym}</Link></li>
                  <li><Link to="/evaluare-nationala" className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.nav_exam}</Link></li>
                  <li><Link to="/exercitii" className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.nav_practice}</Link></li>
                  <li><Link to="/copii" className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.nav_kids}</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="text-sm font-black uppercase tracking-widest text-brand-500 mb-8 border-l-2 border-brand-600 pl-4">{currentT.support}</h4>
                <ul className="space-y-4">
                  <li><Link to="/intrebari-frecvente" className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.faq}</Link></li>
                  <li><Link to="/contact" className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.contactPage}</Link></li>
                  <li><Link to="/termeni" className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.terms}</Link></li>
                  <li><Link to="/confidentialitate" className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.privacy}</Link></li>
                  <li><Link to="/cookies" className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.cookies}</Link></li>
                  <li><button onClick={openCookieSettings} className="text-gray-300 hover:text-white transition-colors font-bold flex items-center gap-2 group text-left"><div className="w-1.5 h-1.5 bg-brand-600 rounded-full opacity-0 group-hover:opacity-100 transition-all"></div>{currentT.cookieSettings}</button></li>
                  <li className="pt-2">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">{currentT.contact}</p>
                    <div className="flex flex-col gap-3">
                      <a href="tel:+40757947933" className="text-gray-300 hover:text-brand-400 transition-colors font-bold flex items-center gap-2">
                        <span className="p-1.5 bg-gray-800 rounded-lg">📞</span> +40 757 947 933
                      </a>
                      <a href="mailto:bernad.beatrice23@gmail.com" className="text-gray-300 hover:text-brand-400 transition-colors font-bold flex items-center gap-2">
                        <span className="p-1.5 bg-gray-800 rounded-lg">✉️</span> bernad.beatrice23@gmail.com
                      </a>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
            <div className="pt-10 border-t border-white/10">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 mb-4 text-center">{currentT.consumerProtection}</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <a href={anpc.sal} target="_blank" rel="noopener noreferrer" className="px-5 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-colors text-xs font-bold">
                  ANPC – Soluționarea Alternativă a Litigiilor (SAL)
                </a>
                <a href={anpc.sol} target="_blank" rel="noopener noreferrer" className="px-5 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-colors text-xs font-bold">
                  Soluționarea Online a Litigiilor (SOL)
                </a>
                <a href={anpc.site} target="_blank" rel="noopener noreferrer" className="px-5 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-colors text-xs font-bold">
                  anpc.ro
                </a>
              </div>
            </div>

            <div className="pt-10 mt-2 border-t border-white/10 text-center text-gray-500 text-[11px] font-bold tracking-widest leading-loose uppercase">
              <div>© 2026 Vorbim-Romaneste.ro. {currentT.rights}</div>
              <div className="text-gray-700 mt-2">{currentT.motto}</div>
            </div>
          </div>
        </footer>

        <CookieConsent lang={lang} />
      </div>
    </>
  );
}

export default App;
