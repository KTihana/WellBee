import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { logCreate } from '../../lib/log';
import './strings.ts';

interface QNode {
  id: string;
  q: string;
  a: string;
  children: QNode[];
}

const makeNode = (prefix: string): QNode => ({ id: `${prefix}-${Math.random().toString(36).slice(2, 7)}`, q: '', a: '', children: [] });

function updateNode(node: QNode, id: string, fn: (n: QNode) => QNode): QNode {
  if (node.id === id) return fn(node);
  return { ...node, children: node.children.map((c) => updateNode(c, id, fn)) };
}

function formatChain(node: QNode, depth = 0): string[] {
  const indent = '  '.repeat(depth);
  const lines: string[] = [];
  if (node.q.trim()) lines.push(`${indent}Q: ${node.q.trim()}`);
  if (node.a.trim()) lines.push(`${indent}A: ${node.a.trim()}`);
  for (const c of node.children) {
    const sub = formatChain(c, depth + 1);
    if (sub.length) lines.push(...sub);
  }
  return lines;
}

function hasContent(node: QNode): boolean {
  return Boolean(node.q.trim() || node.a.trim() || node.children.some(hasContent));
}

function NodeBlock({ node, depth, count, onChange }: { node: QNode; depth: number; count: number; onChange: (id: string, fn: (n: QNode) => QNode) => void }) {
  const { t } = useTranslation();
  const spawn = () => {
    onChange(node.id, (n) => ({
      ...n,
      children: [...n.children, ...Array.from({ length: count }, () => makeNode('q'))],
    }));
  };
  return (
    <div className="ask-branch" data-testid={`ask-node-${depth}`}>
      <div className="ask-pair">
        <input
          type="text"
          className="ask-pair__q"
          value={node.q}
          onChange={(e) => onChange(node.id, (n) => ({ ...n, q: e.target.value }))}
          placeholder={t('mind.ask.qPh')}
          aria-label={t('mind.ask.qPh')}
          data-testid={depth === 0 ? 'ask-root-q' : 'ask-sub-q'}
        />
        <textarea
          className="ask-pair__a"
          rows={2}
          value={node.a}
          onChange={(e) => onChange(node.id, (n) => ({ ...n, a: e.target.value }))}
          placeholder={t('mind.ask.aPh')}
          aria-label={t('mind.ask.aPh')}
          data-testid={depth === 0 ? 'ask-root-a' : 'ask-sub-a'}
        />
      </div>
      {node.children.length > 0 && (
        <div className="ask-children">
          {node.children.map((c) => <NodeBlock key={c.id} node={c} depth={depth + 1} count={count} onChange={onChange} />)}
        </div>
      )}
      {node.a.trim().length > 0 && node.children.length === 0 && (
        <button type="button" className="ui-chip ask-more-btn" onClick={spawn} data-testid={depth === 0 ? 'ask-more-root' : 'ask-more'}>
          <Plus className="nav-icon" aria-hidden="true" />
          {t('mind.ask.more', { count })}
        </button>
      )}
    </div>
  );
}

/** Separate "Ask your question" box on Mind > Journal: ask a question, answer it, spawn 1–3 follow-up questions per answer as deep as needed, then click "I'm done with this" to save to Journal. */
export function AskQuestionCard({ today }: { today: DateKey }) {
  const { t } = useTranslation();
  const [count, setCount] = useState<'1' | '2' | '3'>('3');
  const [root, setRoot] = useState<QNode>(() => makeNode('root'));

  const handleChange = (id: string, fn: (n: QNode) => QNode) => setRoot((cur) => updateNode(cur, id, fn));

  const finish = async () => {
    const lines = formatChain(root);
    if (!lines.length) return;
    const title = root.q.trim() || t('mind.ask.title');
    await logCreate('ventLog', {
      date: today,
      time: new Date().toTimeString().slice(0, 5),
      title,
      text: lines.join('\n'),
    }, t('mind.ask.saved'));
    setRoot(makeNode('root'));
  };

  return (
    <Card className="ask-card" data-testid="mind-ask-card">
      <div className="ask-head">
        <h2 className="ui-card__title">{t('mind.ask.title')}</h2>
        <div className="ask-count" role="group" aria-label={t('mind.ask.count')}>
          <span className="ui-muted ask-count__lbl">{t('mind.ask.count')}</span>
          {(['1', '2', '3'] as const).map((n) => (
            <button
              key={n}
              type="button"
              className={`ui-chip ask-count__btn${count === n ? ' ui-chip--active' : ''}`}
              onClick={() => setCount(n)}
              data-testid={`ask-count-${n}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <NodeBlock node={root} depth={0} count={Number(count)} onChange={handleChange} />
      {hasContent(root) && (
        <div className="ask-foot">
          <Button variant="primary" size="sm" onClick={() => void finish()} data-testid="ask-done">
            {t('mind.ask.done')}
          </Button>
        </div>
      )}
    </Card>
  );
}
