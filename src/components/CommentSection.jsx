import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import './CommentSection.css';
import MangaReactions from './MangaReactions';

// --- UTILS ---
const parseText = (text) => {
    if (!text) return null;
    let processed = text
        .replace(/>!(.*?)!</g, '<span class="spoiler">$1</span>')
        .replace(/\*\*(.*?)\*\*/g, '<span class="fmt-bold">$1</span>')
        .replace(/\*(.*?)\*/g, '<span class="fmt-italic">$1</span>');
    return { __html: processed };
};

const CommentNode = ({ comment, user, onReply, onDelete, onVote, depth = 0 }) => {
    const isOwner = user && user.username === comment.username;
    const [voteState, setVoteState] = useState(Number(comment.user_vote) || 0); // 1, -1, 0
    const [score, setScore] = useState(Number(comment.score) || 0);

    const handleVote = async (val) => {
        if (!user) return alert("Please login to vote");

        let newVal = val;
        if (voteState === val) newVal = 0; // Usage toggle

        // Optimistic Update
        const diff = newVal - voteState;
        setVoteState(newVal);
        setScore(score + diff);

        try {
            await api.voteComment(comment.id, newVal);
        } catch (e) {
            // Revert
            setVoteState(voteState);
            setScore(score);
        }
    };

    return (
        <li className="comment-node" style={{ marginLeft: depth > 0 ? '0' : '0' }}>
            <div className="comment-wrapper">
                <div className="avatar" style={{ backgroundImage: `url(https://api.dicebear.com/7.x/identicon/svg?seed=${comment.username})` }}></div>
                <div className="comment-body">
                    <div className="meta-header">
                        <span className="username">{comment.username}</span>
                        <span className="time">{new Date(comment.created_at).toLocaleDateString()}</span>
                        {isOwner && <button className="action-link delete" onClick={() => onDelete(comment.id)}>Delete</button>}
                    </div>

                    <div
                        className="text-content"
                        dangerouslySetInnerHTML={parseText(comment.content)}
                        onClick={(e) => {
                            if (e.target.classList.contains('spoiler')) {
                                e.target.classList.toggle('revealed');
                            }
                        }}
                    />

                    <div className="action-bar">
                        <div className="vote-wrapper">
                            <button className={`vote-btn up ${voteState === 1 ? 'active' : ''}`} onClick={() => handleVote(1)}>
                                <ThumbsUp className="w-4 h-4" />
                            </button>
                            <span className="vote-score">{score}</span>
                            <button className={`vote-btn down ${voteState === -1 ? 'active' : ''}`} onClick={() => handleVote(-1)}>
                                <ThumbsDown className="w-4 h-4" />
                            </button>
                        </div>
                        <button className="action-link" onClick={() => onReply(comment)}>Reply</button>
                    </div>
                </div>
            </div>

            {comment.replies && comment.replies.length > 0 && (
                <ul className="replies-container">
                    {comment.replies.map(reply => (
                        <CommentNode
                            key={reply.id}
                            comment={reply}
                            user={user}
                            onReply={onReply}
                            onDelete={onDelete}
                            onVote={onVote}
                            depth={depth + 1}
                        />
                    ))}
                </ul>
            )}
        </li>
    );
};

const Editor = ({ onSubmit, onCancel, placeholder = "Join the discussion...", minHeight = "100px", autoFocus = false }) => {
    const [text, setText] = useState("");

    const insertTag = (prefix, suffix) => {
        const textarea = document.getElementById('active-editor');
        if (!textarea) return;

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const current = text;
        const before = current.substring(0, start);
        const after = current.substring(end);
        const selection = current.substring(start, end);

        const newVal = before + prefix + (selection || "") + suffix + after;
        setText(newVal);

        setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(start + prefix.length, start + prefix.length + selection.length);
        }, 10);
    };

    const handleSubmit = () => {
        if (!text.trim()) return;
        onSubmit(text);
        setText("");
    };

    return (
        <div className="editor-container">
            <div className="rich-toolbar">
                <button className="toolbar-btn" onClick={() => insertTag('**', '**')} title="Bold">B</button>
                <button className="toolbar-btn" onClick={() => insertTag('*', '*')} title="Italic">I</button>
                <button className="toolbar-btn" onClick={() => insertTag('>!', '!<')} title="Spoiler">Spoiler</button>
            </div>
            <textarea
                id="active-editor"
                className="comment-input"
                style={{ minHeight }}
                placeholder={placeholder}
                value={text}
                onChange={e => setText(e.target.value)}
                autoFocus={autoFocus}
            />
            <div className="post-action-bar">
                {onCancel && <button className="btn-cancel" onClick={onCancel}>Cancel</button>}
                <button className="btn-primary" disabled={!text.trim()} onClick={handleSubmit}>
                    {onCancel ? 'Reply' : 'Post Comment'}
                </button>
            </div>
        </div>
    );
};

const CommentSection = ({ mangaId, chapter, user }) => {
    const [comments, setComments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [replyTarget, setReplyTarget] = useState(null); // comment object

    const fetchComments = async () => {
        try {
            const raw = await api.getComments(mangaId, chapter);
            // Process into tree
            const map = {};
            const roots = [];

            raw.forEach(c => {
                c.replies = [];
                map[c.id] = c;
            });

            raw.forEach(c => {
                if (c.parent_id && map[c.parent_id]) {
                    map[c.parent_id].replies.push(c);
                } else {
                    roots.push(c);
                }
            });

            setComments(roots);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchComments();
    }, [mangaId, chapter]);

    const handlePost = async (content, parentId = null) => {
        if (!user) return alert("Please login to comment");
        try {
            const newComment = await api.postComment({
                mangaId,
                chapter,
                content,
                parentId
            });
            // Refresh because dealing with tree insertion locally is complex with sorted lists
            fetchComments();
            setReplyTarget(null);
        } catch (e) {
            alert(e.message);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm("Delete this comment?")) return;
        try {
            await api.deleteComment(id);
            fetchComments();
        } catch (e) {
            alert("Failed to delete");
        }
    };

    if (loading) return <div className="text-center py-4 text-gray-500">Loading comments...</div>;

    return (
        <div className="comment-section-container comment-root">
            <MangaReactions mangaId={mangaId} chapter={chapter} user={user} />
            <h3 className="text-xl font-bold mb-4 dark:text-gray-100">Comments</h3>

            {!user && <div className="mb-4 text-sm text-gray-500">Log in to join the discussion.</div>}

            <Editor onSubmit={(text) => handlePost(text)} />

            {/* Reply Modal / Inline Editor */}
            {replyTarget && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setReplyTarget(null)}>
                    <div className="bg-white dark:bg-zinc-900 p-4 rounded-lg w-full max-w-lg" onClick={e => e.stopPropagation()}>
                        <h4 className="font-bold mb-2 dark:text-gray-200">Reply to {replyTarget.username}</h4>
                        <Editor
                            placeholder="Write your reply..."
                            minHeight="80px"
                            autoFocus
                            onSubmit={(text) => handlePost(text, replyTarget.id)}
                            onCancel={() => setReplyTarget(null)}
                        />
                    </div>
                </div>
            )}

            <ul className="comment-list">
                {comments.map(c => (
                    <CommentNode
                        key={c.id}
                        comment={c}
                        user={user}
                        onReply={setReplyTarget}
                        onDelete={handleDelete}
                    />
                ))}
                {comments.length === 0 && <li className="text-gray-500 italic">No comments yet. Be the first!</li>}
            </ul>
        </div>
    );
};

export default CommentSection;
