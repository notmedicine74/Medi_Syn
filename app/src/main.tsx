import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import './styles.css'
import { Nav, Toaster } from './components/ui'
import Today from './pages/Today'
import Library from './pages/Library'
import TopicPage from './pages/Topic'
import Written from './pages/Written'
import Practice from './pages/Practice'
import Viva from './pages/Viva'
import CaseViva from './pages/CaseViva'
import McqRead from './pages/McqRead'
import Cards from './pages/Cards'
import More from './pages/More'
import Search from './pages/Search'
import { QaChapter, TopicRead } from './pages/Read'
import Exam from './pages/Exam'
import McqPractice from './pages/McqPractice'
import { NotesHome, NotesSubjectPage, NotesReader } from './pages/Notes'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <ScrollTop />
      <div className="app">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/library" element={<Library />} />
          <Route path="/library/:section" element={<Library />} />
          <Route path="/library/:section/:system" element={<Library />} />
          <Route path="/topic/:id" element={<TopicPage />} />
          <Route path="/read/qa/:slug" element={<QaChapter />} />
          <Route path="/read/topic/:id" element={<TopicRead />} />
          <Route path="/write/:id/:n" element={<Written />} />
          <Route path="/practice" element={<Practice />} />
          <Route path="/mcq" element={<McqRead />} />
          <Route path="/mcq/:section" element={<McqRead />} />
          <Route path="/mcq/:section/:group" element={<McqRead />} />
          <Route path="/practice/cards" element={<Cards />} />
          <Route path="/practice/mcq" element={<McqPractice />} />
          <Route path="/practice/:mode" element={<Practice />} />
          <Route path="/viva/:id" element={<Viva />} />
          <Route path="/case/:caseId" element={<CaseViva />} />
          <Route path="/cards" element={<Cards />} />
          <Route path="/more" element={<More />} />
          <Route path="/search" element={<Search />} />
          <Route path="/exam" element={<Exam />} />
          <Route path="/notes" element={<NotesHome />} />
          <Route path="/notes/:src/:slug" element={<NotesSubjectPage />} />
          <Route path="/notes/:src/:slug/:n" element={<NotesReader />} />
        </Routes>
      </div>
      <Nav />
      <Toaster />
    </HashRouter>
  </StrictMode>,
)
