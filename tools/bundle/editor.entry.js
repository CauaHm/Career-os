/* Reexporta o TipTap e extensões num global (window.TT) usado por assets/js/notes-editor.js. */
import { Editor, Node, Extension, mergeAttributes, InputRule } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import Highlight from '@tiptap/extension-highlight';
import { Placeholder } from '@tiptap/extensions';
import { Details, DetailsSummary, DetailsContent } from '@tiptap/extension-details';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { Mathematics } from '@tiptap/extension-mathematics';
import { Markdown, MarkdownManager } from '@tiptap/markdown';
import Suggestion from '@tiptap/suggestion';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { common, createLowlight } from 'lowlight';
window.TT = { Editor, Node, Extension, mergeAttributes, InputRule, StarterKit, TaskList, TaskItem, TableKit, Highlight, Placeholder, Details, DetailsSummary, DetailsContent, CodeBlockLowlight, Mathematics, Markdown, MarkdownManager, Suggestion, Plugin, PluginKey, Decoration, DecorationSet, lowlight: createLowlight(common) };
