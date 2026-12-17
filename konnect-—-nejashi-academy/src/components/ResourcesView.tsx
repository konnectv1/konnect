import React, { useMemo, useState } from 'react';
import {
  Archive,
  Bookmark,
  Download,
  Eye,
  FileText,
  FolderOpen,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import type {
  ResourceAttachment,
  ResourceClassification,
  ResourceItem,
  SectionCode,
} from '../types/konnect';
import { canPublishAnnouncement, isSafeMediaUrl } from '../utils/konnectLogic';

export const ResourcesView: React.FC = () => {
  const {
    currentUser,
    state,
    uploadVideoFile,
    createResource,
    toggleFavoriteResource,
    recordResourceDownload,
    addResourceQuestion,
    togglePinResourceQuestion,
    answerResourceQuestion,
    toggleArchiveResource,
  } = useKonnect();

  const [tab, setTab] = useState<'all' | 'videos' | 'favorites' | 'recent' | 'archived'>('all');
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState<'All' | '9' | '10' | '11' | '12'>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'downloads' | 'title'>('newest');
  const [previewItem, setPreviewItem] = useState<ResourceItem | null>(null);
  const [questionInput, setQuestionInput] = useState('');
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});

  // Upload composer
  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('AP Calculus AB');
  const [description, setDescription] = useState('');
  const [grade, setGrade] = useState<'All' | '9' | '10' | '11' | '12'>('11');
  const [section, setSection] = useState<SectionCode>('A');
  const [classification, setClassification] = useState<ResourceClassification>('Lecture Notes');
  const [fileName, setFileName] = useState('Study_Guide.pdf');
  const [fileNotes, setFileNotes] = useState('');

  // Video upload state
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoUploadError, setVideoUploadError] = useState<string | null>(null);
  const [uploadedVideo, setUploadedVideo] = useState<{
    url: string;
    fileName: string;
    sizeLabel: string;
    mimeType: string;
  } | null>(null);
  const [externalVideoUrl, setExternalVideoUrl] = useState('');

  if (!currentUser) return null;
  const canUpload = canPublishAnnouncement(currentUser);

  const filteredResources = useMemo(() => {
    const list = state.resources.filter((r) => {
      if (tab === 'archived') {
        if (!r.archived) return false;
      } else {
        if (r.archived) return false;
      }
      if (tab === 'videos') {
        const hasVideo =
          r.classification === 'Video Lesson' ||
          r.files.some((f) => f.fileType === 'VIDEO' && isSafeMediaUrl(f.videoUrl));
        if (!hasVideo) return false;
      }
      if (tab === 'favorites' && !r.favoritedBy.includes(currentUser.uid)) return false;
      if (tab === 'recent' && !r.recentViewers.includes(currentUser.uid)) return false;
      if (gradeFilter !== 'All' && r.grade !== 'All' && r.grade !== gradeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'downloads') return b.downloads - a.downloads;
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [state.resources, tab, gradeFilter, search, sortBy, currentUser.uid]);

  const activePreview = useMemo(
    () =>
      previewItem
        ? state.resources.find((r) => r.id === previewItem.id) ?? previewItem
        : null,
    [previewItem, state.resources]
  );

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoUploadError(null);
    setVideoUploading(true);
    try {
      const res = await uploadVideoFile(file);
      if (!res.ok || !res.url || !res.fileName) {
        setVideoUploadError(res.error || 'Could not upload video.');
        return;
      }
      setUploadedVideo({
        url: res.url,
        fileName: res.fileName,
        sizeLabel: res.sizeLabel || '1.0 MB',
        mimeType: res.mimeType || 'video/mp4',
      });
      setClassification('Video Lesson');
      setFileName(res.fileName);
    } finally {
      setVideoUploading(false);
    }
  };

  const handleDownload = (res: ResourceItem) => {
    recordResourceDownload(res.id);
    const firstVideo = res.files.find((f) => f.fileType === 'VIDEO' && isSafeMediaUrl(f.videoUrl));
    if (firstVideo && firstVideo.videoUrl) {
      const a = document.createElement('a');
      a.href = firstVideo.videoUrl;
      a.download = firstVideo.name;
      a.click();
      return;
    }

    const content = res.files
      .map((f) => `=== ${f.name} (${f.sizeLabel}) ===\n${f.previewContent}`)
      .join('\n\n');
    const blob = new Blob([`${res.title}\nBy ${res.authorName}\n\n${content}`], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${res.title.replace(/[^a-z0-9]+/gi, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subject.trim()) return;

    const files: ResourceAttachment[] = [];
    const safeExtUrl = externalVideoUrl.trim();
    if (safeExtUrl && !isSafeMediaUrl(safeExtUrl)) {
      setVideoUploadError('External video URL must start with https://');
      return;
    }

    if (uploadedVideo && isSafeMediaUrl(uploadedVideo.url)) {
      files.push({
        name: uploadedVideo.fileName,
        sizeLabel: uploadedVideo.sizeLabel,
        fileType: 'VIDEO',
        videoUrl: uploadedVideo.url,
        mimeType: uploadedVideo.mimeType,
        previewContent:
          fileNotes.trim() || `Video Lesson: ${title.trim()} (${uploadedVideo.fileName})`,
      });
    } else if (safeExtUrl) {
      files.push({
        name: fileName.trim() || `${title.trim().replace(/\s+/g, '_')}.mp4`,
        sizeLabel: 'Stream',
        fileType: 'VIDEO',
        videoUrl: safeExtUrl,
        mimeType: 'video/mp4',
        previewContent: fileNotes.trim() || `Video Lesson Link: ${title.trim()}`,
      });
    }

    if (files.length === 0 || fileNotes.trim()) {
      files.push({
        name:
          files.length === 0
            ? fileName.trim() || 'Study_Material.pdf'
            : `${title.trim().replace(/\s+/g, '_')}_Notes.txt`,
        sizeLabel: '1.1 MB',
        fileType: 'PDF',
        previewContent:
          fileNotes.trim() ||
          `NEJASHI ACADEMY — ${subject}\n${title}\n\nUploaded by ${currentUser.displayName}.`,
      });
    }

    createResource({
      title: title.trim(),
      description: description.trim() || 'Uploaded study pack.',
      subject: subject.trim(),
      grade,
      section,
      classification: uploadedVideo || safeExtUrl ? 'Video Lesson' : classification,
      files,
    });

    setTitle('');
    setDescription('');
    setFileNotes('');
    setUploadedVideo(null);
    setExternalVideoUrl('');
    setVideoUploadError(null);
    setUploadOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Study Resources &amp; Video Library
          </h1>
          <p className="text-sm text-slate-600 dark:text-blue-200/80">
            Lecture notes, recorded video lessons, worksheets, and exam prep organized by grade and
            subject.
          </p>
        </div>

        {canUpload && (
          <button
            type="button"
            onClick={() => setUploadOpen((v) => !v)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] hover:from-[#092356] hover:to-[#1E40AF] text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{uploadOpen ? 'Close Uploader' : 'Upload Resource / Video'}</span>
          </button>
        )}
      </div>

      {/* Teacher / Admin Uploader */}
      {canUpload && uploadOpen && (
        <form
          onSubmit={handleUpload}
          className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200 dark:border-blue-400/25 p-6 space-y-4 shadow-lg"
        >
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Upload Class Material or Video Lesson
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="res-title" className="block text-xs font-semibold mb-1">
                Resource Title
              </label>
              <input
                id="res-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. AP Calculus Unit 5 Video Lecture"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label htmlFor="res-subj" className="block text-xs font-semibold mb-1">
                Subject
              </label>
              <input
                id="res-subj"
                type="text"
                list="academy-subjects-list"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
              {state.subjectsCatalog.length > 0 && (
                <datalist id="academy-subjects-list">
                  {state.subjectsCatalog.map((subj) => (
                    <option key={subj} value={subj} />
                  ))}
                </datalist>
              )}
            </div>
            <div>
              <label htmlFor="res-class" className="block text-xs font-semibold mb-1">
                Classification
              </label>
              <select
                id="res-class"
                value={classification}
                onChange={(e) => setClassification(e.target.value as ResourceClassification)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="Lecture Notes">Lecture Notes</option>
                <option value="Video Lesson">Video Lesson</option>
                <option value="Worksheet">Worksheet</option>
                <option value="Exam Prep">Exam Prep</option>
                <option value="Syllabus">Syllabus</option>
                <option value="Lab Guide">Lab Guide</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="res-grade" className="block text-xs font-semibold mb-1">
                Target Grade
              </label>
              <select
                id="res-grade"
                value={grade}
                onChange={(e) => setGrade(e.target.value as 'All' | '9' | '10' | '11' | '12')}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="All">All Grades</option>
                <option value="9">Grade 9</option>
                <option value="10">Grade 10</option>
                <option value="11">Grade 11</option>
                <option value="12">Grade 12</option>
              </select>
            </div>
            <div>
              <label htmlFor="res-sec" className="block text-xs font-semibold mb-1">
                Section
              </label>
              <select
                id="res-sec"
                value={section}
                onChange={(e) => setSection(e.target.value as SectionCode)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="All">All Sections</option>
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
              </select>
            </div>
            <div>
              <label htmlFor="res-file" className="block text-xs font-semibold mb-1">
                Attachment Filename
              </label>
              <input
                id="res-file"
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>

          {/* Video Upload Option */}
          <div className="rounded-xl bg-blue-50/75 dark:bg-slate-800/70 border border-blue-200/80 dark:border-blue-400/20 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-sky-300">
                <Video className="w-4 h-4" aria-hidden="true" />
                <span>Video Upload Option (MP4, WebM, OGG, MOV — up to 30 MB)</span>
              </div>
              {uploadedVideo && (
                <button
                  type="button"
                  onClick={() => setUploadedVideo(null)}
                  className="text-xs text-red-600 dark:text-red-300 hover:underline cursor-pointer"
                >
                  Remove Video
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-blue-400 bg-white/80 dark:bg-slate-900/60 hover:bg-blue-50 dark:hover:bg-slate-900 text-xs font-semibold text-blue-800 dark:text-sky-200 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {videoUploading
                    ? 'Uploading Video...'
                    : uploadedVideo
                    ? `Uploaded: ${uploadedVideo.fileName} (${uploadedVideo.sizeLabel})`
                    : 'Choose Video File from Device'}
                </span>
                <input
                  id="res-video-file"
                  type="file"
                  accept="video/mp4,video/webm,video/ogg,video/quicktime"
                  onChange={(e) => void handleVideoFileChange(e)}
                  className="sr-only"
                />
              </label>

              <div>
                <label htmlFor="res-video-url" className="block text-[11px] font-semibold mb-1">
                  Or External HTTPS Video URL (optional)
                </label>
                <input
                  id="res-video-url"
                  type="url"
                  value={externalVideoUrl}
                  onChange={(e) => setExternalVideoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
            </div>

            {videoUploadError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-300">
                {videoUploadError}
              </p>
            )}

            {uploadedVideo && isSafeMediaUrl(uploadedVideo.url) && (
              <video
                controls
                preload="metadata"
                src={uploadedVideo.url}
                className="w-full max-h-56 rounded-xl bg-black border border-slate-300 dark:border-slate-700"
              />
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="res-desc" className="block text-xs font-semibold mb-1">
                Description
              </label>
              <textarea
                id="res-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of topics covered..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label htmlFor="res-notes" className="block text-xs font-semibold mb-1">
                Document / Lesson Companion Notes
              </label>
              <textarea
                id="res-notes"
                rows={2}
                value={fileNotes}
                onChange={(e) => setFileNotes(e.target.value)}
                placeholder="Optional text/formulas shown alongside the material..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={videoUploading}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Publish Study Material
            </button>
          </div>
        </form>
      )}

      {/* Filter & Navigation Toolbar */}
      <div className="rounded-2xl bg-white/80 dark:bg-[#0B1E3F]/80 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-blue-50/80 dark:bg-slate-800/80 w-fit">
          {(
            [
              ['all', 'All Library'],
              ['videos', 'Video Lessons'],
              ['favorites', 'Favorites'],
              ['recent', 'Recently Viewed'],
              ...(canUpload ? [['archived', 'Archived']] : []),
            ] as ['all' | 'videos' | 'favorites' | 'recent' | 'archived', string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === id
                  ? 'bg-white dark:bg-blue-600 text-blue-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, videos, subjects..."
              aria-label="Search resources"
              className="pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs w-56"
            />
          </div>

          <select
            aria-label="Filter by grade"
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value as 'All' | '9' | '10' | '11' | '12')}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          >
            <option value="All">All Grades</option>
            <option value="9">Grade 9</option>
            <option value="10">Grade 10</option>
            <option value="11">Grade 11</option>
            <option value="12">Grade 12</option>
          </select>

          <select
            aria-label="Sort resources"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'downloads' | 'title')}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          >
            <option value="newest">Newest First</option>
            <option value="downloads">Most Downloaded</option>
            <option value="title">Alphabetical</option>
          </select>
        </div>
      </div>

      {/* Resource Grid */}
      {filteredResources.length === 0 ? (
        <div className="rounded-2xl bg-white/80 dark:bg-[#0B1E3F]/80 border border-blue-200/70 dark:border-blue-400/20 p-12 text-center space-y-2">
          <FolderOpen className="w-8 h-8 text-blue-500 mx-auto" aria-hidden="true" />
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            No resources match this view
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {canUpload
              ? 'Use "Upload Resource / Video" above to publish notes or video lessons.'
              : 'Resources and video lessons uploaded by your teachers will appear here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredResources.map((res) => {
            const isFav = res.favoritedBy.includes(currentUser.uid);
            const hasVideo = res.files.some(
              (f) => f.fileType === 'VIDEO' && isSafeMediaUrl(f.videoUrl)
            );
            return (
              <article
                key={res.id}
                className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 shadow-[0_8px_28px_rgba(12,35,75,0.06)] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="text-xs text-slate-500 dark:text-blue-200/75 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      {hasVideo && (
                        <Video className="w-3.5 h-3.5 text-blue-600 dark:text-sky-300" aria-hidden="true" />
                      )}
                      <span>
                        {res.subject} · {res.classification}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteResource(res.id)}
                      aria-label={`Favorite ${res.title}`}
                      className={`p-1 rounded-lg transition-colors cursor-pointer ${
                        isFav
                          ? 'text-blue-600 dark:text-sky-300'
                          : 'text-slate-400 hover:text-blue-600'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {res.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {res.description}
                  </p>

                  <div className="pt-2 space-y-1">
                    {res.files.map((f, idx) => (
                      <div
                        key={idx}
                        className="text-xs text-slate-600 dark:text-blue-100/80 flex items-center justify-between gap-2"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          {f.fileType === 'VIDEO' ? (
                            <Video className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                          )}
                          <span className="truncate">{f.name}</span>
                        </span>
                        <span className="font-mono text-slate-400 shrink-0">{f.sizeLabel}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {res.downloads} downloads · {res.comments.length} Q&amp;A
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(res)}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-slate-800 hover:bg-blue-100 text-blue-800 dark:text-sky-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{hasVideo ? 'Watch' : 'Preview'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(res)}
                      aria-label={`Download ${res.title}`}
                      className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Document & Video Preview Modal */}
      {activePreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${activePreview.title}`}
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0B1E3F] border border-blue-200 dark:border-blue-400/25 shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-blue-200/75">
                  {activePreview.subject} · Grade {activePreview.grade} · {activePreview.authorName}
                </div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {activePreview.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Close document preview"
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {activePreview.files.map((f, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-blue-800 dark:text-sky-300">
                    <span>{f.name}</span>
                    <span className="font-mono">
                      {f.fileType} · {f.sizeLabel}
                    </span>
                  </div>
                  {f.fileType === 'VIDEO' && isSafeMediaUrl(f.videoUrl) ? (
                    <video
                      controls
                      preload="metadata"
                      src={f.videoUrl}
                      className="w-full max-h-[380px] rounded-xl bg-black border border-slate-300 dark:border-slate-700"
                    />
                  ) : (
                    <pre className="text-xs font-mono text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {f.previewContent}
                    </pre>
                  )}
                </div>
              ))}
            </div>

            {/* Q&A Section */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-blue-600" aria-hidden="true" />
                  <span>Questions &amp; Answers ({activePreview.comments.length})</span>
                </h3>
                <div className="flex items-center gap-2">
                  {canUpload && (
                    <button
                      type="button"
                      onClick={() => {
                        toggleArchiveResource(activePreview.id);
                        setPreviewItem(null);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{activePreview.archived ? 'Restore' : 'Archive'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownload(activePreview)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {activePreview.comments.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl bg-blue-50/50 dark:bg-slate-800/60 border border-blue-100 dark:border-slate-700 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 dark:text-white">
                        {q.authorName}
                        {q.pinned ? ' · Pinned' : ''}
                        {q.answered ? ' · Answered' : ''}
                      </span>
                      {canUpload && (
                        <button
                          type="button"
                          onClick={() => togglePinResourceQuestion(activePreview.id, q.id)}
                          className="text-blue-700 dark:text-sky-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pin className="w-3 h-3" />
                          <span>{q.pinned ? 'Unpin' : 'Pin'}</span>
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-100">{q.body}</p>
                    {q.answerText && (
                      <div className="pt-2 border-t border-blue-100 dark:border-slate-700 text-xs text-blue-900 dark:text-sky-200">
                        <span className="font-semibold">Faculty Answer: </span>
                        {q.answerText}
                      </div>
                    )}
                    {canUpload && !q.answered && (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={answerDrafts[q.id] || ''}
                          onChange={(e) =>
                            setAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="Write official answer..."
                          className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const txt = (answerDrafts[q.id] || '').trim();
                            if (txt) {
                              answerResourceQuestion(activePreview.id, q.id, txt);
                              setAnswerDrafts((prev) => ({ ...prev, [q.id]: '' }));
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Answer
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!questionInput.trim()) return;
                  addResourceQuestion(activePreview.id, questionInput);
                  setQuestionInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  placeholder="Ask a question about this resource..."
                  aria-label="Ask a question about this resource"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Post Question
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
