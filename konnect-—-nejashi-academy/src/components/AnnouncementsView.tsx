import React, { useMemo, useState } from 'react';
import { Archive, Megaphone, Plus, Search } from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import type { Announcement, AnnouncementCategory, SectionCode } from '../types/konnect';
import { canPublishAnnouncement, getVisibleAnnouncements } from '../utils/konnectLogic';

export const AnnouncementsView: React.FC = () => {
  const { currentUser, state, createAnnouncement, toggleArchiveAnnouncement } = useKonnect();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | AnnouncementCategory>('All');
  const [showArchived, setShowArchived] = useState(false);
  const [selected, setSelected] = useState<Announcement | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer form
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('Academic');
  const [targetGrade, setTargetGrade] = useState<'All' | '9' | '10' | '11' | '12'>('All');
  const [targetSection, setTargetSection] = useState<SectionCode>('All');
  const [urgent, setUrgent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!currentUser) return null;
  const canPublish = canPublishAnnouncement(currentUser);

  const visibleList = useMemo(() => {
    const scoped = getVisibleAnnouncements(state.announcements, currentUser, showArchived);
    return scoped.filter((a) => {
      if (showArchived ? !a.archived : a.archived) return false;
      if (categoryFilter !== 'All' && a.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          a.body.toLowerCase().includes(q) ||
          a.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [state.announcements, currentUser, showArchived, categoryFilter, search]);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setFormError('Title and announcement message are required.');
      return;
    }
    createAnnouncement({
      title: title.trim(),
      body: body.trim(),
      category,
      targetGrade,
      targetSection,
      urgent,
    });
    setTitle('');
    setBody('');
    setUrgent(false);
    setFormError(null);
    setComposerOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Announcements
          </h1>
          <p className="text-sm text-slate-600 dark:text-blue-200/80">
            School-wide, grade, and section notices for Nejashi Academy.
          </p>
        </div>

        {canPublish && (
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] hover:from-[#092356] hover:to-[#1E40AF] text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{composerOpen ? 'Close Composer' : 'New Announcement'}</span>
          </button>
        )}
      </div>

      {/* Teacher/Admin Composer */}
      {canPublish && composerOpen && (
        <form
          onSubmit={handlePublish}
          className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200 dark:border-blue-400/25 p-6 space-y-4 shadow-lg"
        >
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Publish New Announcement
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="ann-title" className="block text-xs font-semibold mb-1">
                Headline
              </label>
              <input
                id="ann-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Grade 11 Physics Lab Rescheduled"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ann-cat" className="block text-xs font-semibold mb-1">
                Category
              </label>
              <select
                id="ann-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="Academic">Academic</option>
                <option value="General">General</option>
                <option value="Exam">Exam</option>
                <option value="Club">Club</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="ann-grade" className="block text-xs font-semibold mb-1">
                  Grade
                </label>
                <select
                  id="ann-grade"
                  value={targetGrade}
                  onChange={(e) =>
                    setTargetGrade(e.target.value as 'All' | '9' | '10' | '11' | '12')
                  }
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  <option value="All">All</option>
                  <option value="9">Grade 9</option>
                  <option value="10">Grade 10</option>
                  <option value="11">Grade 11</option>
                  <option value="12">Grade 12</option>
                </select>
              </div>
              <div>
                <label htmlFor="ann-sec" className="block text-xs font-semibold mb-1">
                  Section
                </label>
                <select
                  id="ann-sec"
                  value={targetSection}
                  onChange={(e) => setTargetSection(e.target.value as SectionCode)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  <option value="All">All</option>
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="C">C</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="ann-body" className="block text-xs font-semibold mb-1">
              Message Details
            </label>
            <textarea
              id="ann-body"
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write clear instructions for students and faculty..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={urgent}
                onChange={(e) => setUrgent(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Mark as Urgent Priority Alert</span>
            </label>

            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              Publish Announcement
            </button>
          </div>
          {formError && <p className="text-xs text-red-600 font-medium">{formError}</p>}
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl bg-white/80 dark:bg-[#0B1E3F]/80 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search announcements..."
            aria-label="Search announcements"
            className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-blue-50/80 dark:bg-slate-800/80">
            {(['All', 'Academic', 'Exam', 'Club', 'General'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white dark:bg-blue-600 text-blue-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {canPublish && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                showArchived
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              {showArchived ? 'Viewing Archived' : 'Show Archived'}
            </button>
          )}
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white/80 dark:bg-[#0B1E3F]/80 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {visibleList.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Megaphone className="w-8 h-8 text-blue-400 mx-auto" aria-hidden="true" />
              <div className="text-sm font-semibold text-slate-800 dark:text-white">
                No announcements found
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adjust your search or category filter to view updates.
              </p>
            </div>
          ) : (
            visibleList.map((ann) => {
              const isSelected = selected?.id === ann.id;
              return (
                <button
                  key={ann.id}
                  type="button"
                  onClick={() => setSelected(ann)}
                  className={`w-full text-left p-5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/90 dark:bg-blue-900/35'
                      : 'hover:bg-blue-50/40 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="text-xs text-slate-500 dark:text-blue-200/75 flex flex-wrap items-center gap-2">
                    {ann.urgent && (
                      <>
                        <span className="font-bold text-red-600 dark:text-red-400">Urgent</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span>{ann.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Grade {ann.targetGrade}
                      {ann.targetSection !== 'All' ? `-${ann.targetSection}` : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{ann.createdAt.slice(0, 10)}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-1.5">
                    {ann.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                    {ann.body}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <aside className="lg:col-span-5 rounded-2xl bg-white/80 dark:bg-[#0B1E3F]/80 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-6 h-fit">
          {selected ? (
            <div className="space-y-4">
              <div className="text-xs text-slate-500 dark:text-blue-200/75 flex items-center gap-2">
                {selected.urgent && (
                  <>
                    <span className="font-bold text-red-600 dark:text-red-400">Urgent</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>{selected.category}</span>
                <span aria-hidden="true">·</span>
                <span>{selected.readCount} reads</span>
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {selected.title}
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {selected.body}
              </p>
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>Posted by {selected.authorName}</span>
                {canPublish && (
                  <button
                    type="button"
                    onClick={() => {
                      toggleArchiveAnnouncement(selected.id);
                      setSelected(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{selected.archived ? 'Restore' : 'Archive'}</span>
                  </button>
                )}
              </div>

              {selected.editHistory.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Edit History
                  </div>
                  {selected.editHistory.map((h, i) => (
                    <div key={i} className="text-xs text-slate-500 dark:text-slate-400">
                      {h.editedAt.slice(0, 10)} · {h.editorName}: {h.summary}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Select an announcement to read the full notice and audience details.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
