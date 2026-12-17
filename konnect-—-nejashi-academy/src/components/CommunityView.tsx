import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Edit3,
  MessageSquare,
  Pin,
  Plus,
  Search,
  ThumbsUp,
  Trash2,
  Users,
} from 'lucide-react';
import { useKonnect } from '../context/KonnectContext';
import type { CommunityPost } from '../types/konnect';
import { canModerateCommunity } from '../utils/konnectLogic';

const REACTION_LABELS: [keyof CommunityPost['reactions'], string][] = [
  ['insight', 'Insightful'],
  ['helpful', 'Helpful'],
  ['celebrate', 'Celebrate'],
  ['question', 'Curious'],
  ['applause', 'Applause'],
];

export const CommunityView: React.FC = () => {
  const {
    currentUser,
    state,
    createCommunityPost,
    editCommunityPost,
    deleteCommunityPost,
    togglePinPost,
    toggleBookmarkPost,
    togglePostReaction,
    votePoll,
    addCommunityComment,
    createClubCommunity,
    requestJoinClub,
    approveClubMember,
  } = useKonnect();

  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    state.communities[0]?.id || 'comm_11a'
  );
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'pinned' | 'newest' | 'top'>('pinned');
  const [onlyBookmarks, setOnlyBookmarks] = useState(false);

  // New Post form
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postCategory, setPostCategory] = useState<CommunityPost['category']>('Discussion');
  const [pollRaw, setPollRaw] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);

  // Edit state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');

  // Reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyToParent, setReplyToParent] = useState<Record<string, string | undefined>>({});

  // New club form (Admin)
  const [clubName, setClubName] = useState('');
  const [clubDesc, setClubDesc] = useState('');
  const [clubFormOpen, setClubFormOpen] = useState(false);

  if (!currentUser) return null;
  const isMod = canModerateCommunity(currentUser);

  const activeChannel = useMemo(
    () =>
      state.communities.find((c) => c.id === selectedChannelId) ?? state.communities[0],
    [state.communities, selectedChannelId]
  );

  const channelPosts = useMemo(() => {
    if (!activeChannel) return [];
    const list = state.posts.filter((p) => {
      if (p.communityId !== activeChannel.id) return false;
      if (onlyBookmarks && !p.bookmarkedBy.includes(currentUser.uid)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.body.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'pinned') {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (sortBy === 'top') {
        const count = (p: CommunityPost) =>
          Object.values(p.reactions).reduce((acc, arr) => acc + arr.length, 0);
        return count(b) - count(a);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [state.posts, activeChannel, onlyBookmarks, search, sortBy, currentUser.uid]);

  const isMember = activeChannel
    ? activeChannel.memberIds.includes(currentUser.uid) || currentUser.role === 'admin'
    : false;
  const isPending = activeChannel
    ? activeChannel.pendingRequestIds.includes(currentUser.uid)
    : false;

  const handlePublishPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChannel || !postTitle.trim() || !postBody.trim()) return;
    const pollOptions =
      postCategory === 'Poll'
        ? pollRaw
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
    createCommunityPost({
      communityId: activeChannel.id,
      title: postTitle,
      body: postBody,
      category: postCategory,
      pollOptions,
    });
    setPostTitle('');
    setPostBody('');
    setPollRaw('');
    setComposerOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Academy Community
          </h1>
          <p className="text-sm text-slate-600 dark:text-blue-200/80">
            Class homeroom spaces and student clubs for questions, polls, and peer help.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {currentUser.role === 'admin' && (
            <button
              type="button"
              onClick={() => setClubFormOpen((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-400/20 text-xs font-semibold cursor-pointer"
            >
              {clubFormOpen ? 'Close Club Form' : 'Create Club'}
            </button>
          )}
          {activeChannel && (
            <button
              type="button"
              onClick={() => setComposerOpen((v) => !v)}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{composerOpen ? 'Close Post' : 'New Post'}</span>
            </button>
          )}
        </div>
      </div>

      {clubFormOpen && currentUser.role === 'admin' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!clubName.trim()) return;
            createClubCommunity(clubName, clubDesc);
            setClubName('');
            setClubDesc('');
            setClubFormOpen(false);
          }}
          className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200 dark:border-blue-400/25 p-5 grid grid-cols-1 md:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold mb-1">Club Name</label>
            <input
              type="text"
              required
              value={clubName}
              onChange={(e) => setClubName(e.target.value)}
              placeholder="e.g. Science Olympiad Club"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Description</label>
            <input
              type="text"
              value={clubDesc}
              onChange={(e) => setClubDesc(e.target.value)}
              placeholder="Club focus and weekly meeting goals"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            Launch Club Channel
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Channel Sidebar */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-4 space-y-2">
            <h2 className="font-display text-xs font-bold text-slate-500 dark:text-blue-200/70 px-2">
              Channels &amp; Clubs
            </h2>
            {state.communities.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 px-2 py-4">
                No channels or clubs created yet.
              </p>
            ) : (
              state.communities.map((ch) => {
                const active = ch.id === activeChannel?.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChannelId(ch.id)}
                    className={`w-full text-left p-3 rounded-xl transition-colors cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#0C2D6B] to-[#1D4ED8] text-white'
                        : 'hover:bg-blue-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <div className="text-sm font-bold">{ch.name}</div>
                    <div
                      className={`text-xs mt-0.5 line-clamp-1 ${
                        active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {ch.type === 'auto_class' ? 'Homeroom Section' : 'Student Club'} ·{' '}
                      {ch.memberIds.length} members
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {activeChannel && activeChannel.pendingRequestIds.length > 0 && isMod && (
            <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-4 space-y-3">
              <h3 className="font-display text-xs font-bold text-slate-800 dark:text-white">
                Pending Club Join Requests ({activeChannel.pendingRequestIds.length})
              </h3>
              {activeChannel.pendingRequestIds.map((uid) => {
                const u = state.users.find((x) => x.uid === uid);
                return (
                  <div key={uid} className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium truncate">{u?.displayName || uid}</span>
                    <button
                      type="button"
                      onClick={() => approveClubMember(activeChannel.id, uid)}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Approve</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Discussion Feed */}
        <div className="lg:col-span-8 space-y-4">
          {activeChannel && (
            <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {activeChannel.name}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {activeChannel.description}
                </p>
              </div>
              {!isMember && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => requestJoinClub(activeChannel.id)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {isPending ? 'Membership Requested' : 'Request Membership'}
                </button>
              )}
            </div>
          )}

          {/* New Post Composer */}
          {composerOpen && (
            <form
              onSubmit={handlePublishPost}
              className="rounded-2xl bg-white/90 dark:bg-[#0B1E3F]/90 border border-blue-200 dark:border-blue-400/25 p-5 space-y-3 shadow-md"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="post-title" className="block text-xs font-semibold mb-1">
                    Discussion Title
                  </label>
                  <input
                    id="post-title"
                    type="text"
                    required
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="Ask a question or start a study thread..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="post-cat" className="block text-xs font-semibold mb-1">
                    Category
                  </label>
                  <select
                    id="post-cat"
                    value={postCategory}
                    onChange={(e) =>
                      setPostCategory(e.target.value as CommunityPost['category'])
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    <option value="Discussion">Discussion</option>
                    <option value="Question">Question</option>
                    <option value="Study Tip">Study Tip</option>
                    <option value="Poll">Poll</option>
                  </select>
                </div>
              </div>
              <textarea
                rows={3}
                required
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                placeholder="Write your text post..."
                aria-label="Post body"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
              {postCategory === 'Poll' && (
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Poll Options (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={pollRaw}
                    onChange={(e) => setPollRaw(e.target.value)}
                    placeholder={'Option A\nOption B\nOption C'}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Publish to Channel
                </button>
              </div>
            </form>
          )}

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search threads..."
                aria-label="Search community posts"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyBookmarks((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  onlyBookmarks
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white/85 dark:bg-[#0B1E3F]/85 border-blue-200/70 dark:border-blue-400/20'
                }`}
              >
                Bookmarks
              </button>
              <select
                aria-label="Sort posts"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'pinned' | 'newest' | 'top')}
                className="px-3 py-2 rounded-xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 text-xs"
              >
                <option value="pinned">Pinned First</option>
                <option value="newest">Newest</option>
                <option value="top">Most Reactions</option>
              </select>
            </div>
          </div>

          {/* Posts */}
          {channelPosts.length === 0 ? (
            <div className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 border border-blue-200/70 dark:border-blue-400/20 p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-blue-500 mx-auto" aria-hidden="true" />
              <div className="text-sm font-semibold">No posts in this channel yet</div>
              <p className="text-xs text-slate-500">Start the first discussion or poll above.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {channelPosts.map((post) => {
                const isAuthor = post.authorId === currentUser.uid;
                const bookmarked = post.bookmarkedBy.includes(currentUser.uid);
                const topComments = post.comments.filter((c) => !c.parentCommentId);

                return (
                  <article
                    key={post.id}
                    className="rounded-2xl bg-white/85 dark:bg-[#0B1E3F]/85 backdrop-blur-xl border border-blue-200/70 dark:border-blue-400/20 p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-blue-200/75">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-800 dark:text-white">
                          {post.authorName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{post.category}</span>
                        {post.pinned && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-700 dark:text-sky-300 font-semibold">
                              Pinned
                            </span>
                          </>
                        )}
                        {post.edited && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Edited</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleBookmarkPost(post.id)}
                          aria-label={`Bookmark ${post.title}`}
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            bookmarked ? 'text-blue-600 dark:text-sky-300' : 'text-slate-400'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-current' : ''}`} />
                        </button>
                        {isMod && (
                          <button
                            type="button"
                            onClick={() => togglePinPost(post.id)}
                            aria-label={`Pin ${post.title}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 cursor-pointer"
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isAuthor && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPostId(post.id);
                              setEditTitle(post.title);
                              setEditBody(post.body);
                            }}
                            aria-label={`Edit ${post.title}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {(isAuthor || isMod) && (
                          <button
                            type="button"
                            onClick={() => deleteCommunityPost(post.id)}
                            aria-label={`Delete ${post.title}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {editingPostId === post.id ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold"
                        />
                        <textarea
                          rows={2}
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              editCommunityPost(post.id, editTitle, editBody);
                              setEditingPostId(null);
                            }}
                            className="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPostId(null)}
                            className="px-3 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {post.title}
                        </h3>
                        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                          {post.body}
                        </p>
                      </>
                    )}

                    {/* Poll */}
                    {post.pollOptions && post.pollOptions.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {post.pollOptions.map((opt) => {
                          const totalVotes = post.pollOptions!.reduce(
                            (acc, o) => acc + o.voterIds.length,
                            0
                          );
                          const pct =
                            totalVotes > 0
                              ? Math.round((opt.voterIds.length / totalVotes) * 100)
                              : 0;
                          const voted = opt.voterIds.includes(currentUser.uid);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => votePoll(post.id, opt.id)}
                              className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                voted
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                              }`}
                            >
                              <span className="font-medium">{opt.label}</span>
                              <span className="font-mono">
                                {opt.voterIds.length} ({pct}%)
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* 5 Reactions */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {REACTION_LABELS.map(([key, label]) => {
                        const active = post.reactions[key].includes(currentUser.uid);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => togglePostReaction(post.id, key)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              active
                                ? 'bg-blue-600 text-white'
                                : 'bg-blue-50/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-100'
                            }`}
                          >
                            <ThumbsUp className="w-3 h-3" aria-hidden="true" />
                            <span>{label}</span>
                            <span className="font-mono">{post.reactions[key].length}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Threaded Comments */}
                    <div className="pt-2 space-y-2.5">
                      {topComments.map((cmt) => {
                        const replies = post.comments.filter((r) => r.parentCommentId === cmt.id);
                        return (
                          <div key={cmt.id} className="space-y-1.5">
                            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 text-xs space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {cmt.authorName}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReplyToParent((prev) => ({ ...prev, [post.id]: cmt.id }))
                                  }
                                  className="text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
                                >
                                  Reply
                                </button>
                              </div>
                              <p className="text-slate-700 dark:text-slate-200">{cmt.body}</p>
                            </div>
                            {replies.map((rep) => (
                              <div
                                key={rep.id}
                                className="ml-6 rounded-xl bg-blue-50/60 dark:bg-slate-800/40 p-2.5 text-xs space-y-0.5"
                              >
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {rep.authorName}
                                </span>
                                <p className="text-slate-700 dark:text-slate-200">{rep.body}</p>
                              </div>
                            ))}
                          </div>
                        );
                      })}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const txt = (replyDrafts[post.id] || '').trim();
                          if (!txt) return;
                          addCommunityComment(post.id, txt, replyToParent[post.id]);
                          setReplyDrafts((prev) => ({ ...prev, [post.id]: '' }));
                          setReplyToParent((prev) => ({ ...prev, [post.id]: undefined }));
                        }}
                        className="flex gap-2 pt-1"
                      >
                        <input
                          type="text"
                          value={replyDrafts[post.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder={
                            replyToParent[post.id] ? 'Write a threaded reply...' : 'Add a comment...'
                          }
                          aria-label={`Comment on ${post.title}`}
                          className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reply</span>
                        </button>
                      </form>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
