import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronLeft } from 'lucide-react';
import { Button, Chip, CloseButton, SwitchRow, Tick } from '../../components/ui';
import { SCAN_DOMAINS, type ScanDomain } from '../../lib/ai/productScanner.ts';
import type { ScannedHaul, ScannedLab } from '../../lib/ai/visionSuite.ts';
import { saveScannedHaul, saveScannedLab } from '../../lib/ai/saveVisionResult.ts';

export function HaulReview({
  haul,
  onChange,
  onBack,
  onClose,
  onSaved,
}: {
  haul: ScannedHaul;
  onChange: (next: ScannedHaul) => void;
  onBack: () => void;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [draftVals, setDraftVals] = useState<Record<string, string>>({});
  const selectedCount = haul.items.filter((i) => i.selected && i.name.trim()).length;

  const cycleDomain = (id: string, cur: ScanDomain) => {
    const idx = SCAN_DOMAINS.indexOf(cur);
    const next = SCAN_DOMAINS[(idx + 1) % SCAN_DOMAINS.length];
    onChange({
      ...haul,
      items: haul.items.map((it) => (it.id === id ? { ...it, domain: next } : it)),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCount || saving) return;
    setSaving(true);
    try {
      const n = await saveScannedHaul(haul);
      if (n > 0) {
        onSaved?.();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="sheet__body pscan" onSubmit={(e) => void handleSave(e)} data-testid="pscan-haul-review">
      <div className="sheet__head">
        <Button type="button" size="sm" onClick={onBack} data-testid="pscan-back">
          <ChevronLeft className="nav-icon" aria-hidden="true" />
          {t('scanner.retake')}
        </Button>
        <CloseButton onClick={onClose} />
      </div>
      <h2 id="pscan-title" className="ui-card__title">
        {haul.sourceLabel || t('scanner.haulTitle', { count: haul.items.length })}
      </h2>

      {haul.items.length === 0 ? (
        <p className="pscan__sub">{t('scanner.haulEmpty')}</p>
      ) : (
        <ul className="pscan__list">
          {haul.items.map((it) => (
            <li key={it.id} className="pscan__row" data-off={it.selected ? undefined : '1'}>
              <div className="pscan__row-top">
                <Tick
                  id={`haul-${it.id}`}
                  label={it.name}
                  checked={it.selected}
                  onChange={() =>
                    onChange({
                      ...haul,
                      items: haul.items.map((x) => (x.id === it.id ? { ...x, selected: !x.selected } : x)),
                    })
                  }
                />
                <div className="pscan__row-main">
                  <span className="pscan__row-name">{it.brand ? `${it.brand} ${it.name}` : it.name}</span>
                  {it.domain === 'food' && it.quantity && (
                    <span className="pscan__row-sub">{it.quantity} {it.unit} · {t(`inv.${it.location}`)}</span>
                  )}
                  {it.domain === 'supplement' && it.hasGelatin && (
                    <span className="pscan__row-sub">{t('scanner.gelatinWarn')}</span>
                  )}
                </div>
                <Chip active onClick={() => cycleDomain(it.id, it.domain)}>
                  {t(`scanner.domain.${it.domain}`)}
                </Chip>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="sheet__actions">
        <Button type="submit" variant="primary" block disabled={!selectedCount || saving} data-testid="pscan-haul-save">
          <Check className="nav-icon" aria-hidden="true" />
          {saving ? t('scanner.saving') : t('scanner.haulAddBtn', { count: selectedCount })}
        </Button>
      </div>
    </form>
  );
}

export function LabReview({
  lab,
  onChange,
  onBack,
  onClose,
  onSaved,
}: {
  lab: ScannedLab;
  onChange: (next: ScannedLab) => void;
  onBack: () => void;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [draftVals, setDraftVals] = useState<Record<string, string>>({});
  const selectedCount = lab.results.filter((r) => r.selected).length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCount || saving) return;
    setSaving(true);
    try {
      const ok = await saveScannedLab(lab);
      if (ok) {
        onSaved?.();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="sheet__body pscan" onSubmit={(e) => void handleSave(e)} data-testid="pscan-lab-review">
      <div className="sheet__head">
        <Button type="button" size="sm" onClick={onBack} data-testid="pscan-back">
          <ChevronLeft className="nav-icon" aria-hidden="true" />
          {t('scanner.retake')}
        </Button>
        <CloseButton onClick={onClose} />
      </div>
      <h2 id="pscan-title" className="ui-card__title">
        {t('scanner.labTitle', { count: lab.results.length })}
      </h2>

      <div className="pscan__grid2 pscan__grid2--date">
        <div className="field">
          <label htmlFor="pscan-lab-date" className="field__label">{t('scanner.labDate')}</label>
          <input id="pscan-lab-date" type="date" className="ui-input field__input" value={lab.date} onChange={(e) => onChange({ ...lab, date: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="pscan-lab-clinic" className="field__label">{t('scanner.labClinic')}</label>
          <input id="pscan-lab-clinic" className="ui-input field__input" value={lab.lab} onChange={(e) => onChange({ ...lab, lab: e.target.value })} />
        </div>
      </div>

      <SwitchRow label={t('scanner.labFasting')} on={lab.fasting} onToggle={() => onChange({ ...lab, fasting: !lab.fasting })} />

      {lab.results.length === 0 ? (
        <p className="pscan__sub">{t('scanner.labEmpty')}</p>
      ) : (
        <ul className="pscan__list">
          {lab.results.map((r) => (
            <li key={r.id} className="pscan__row" data-off={r.selected ? undefined : '1'}>
              <div className="pscan__row-top">
                <Tick
                  id={`lab-${r.id}`}
                  label={r.label}
                  checked={r.selected}
                  onChange={() =>
                    onChange({
                      ...lab,
                      results: lab.results.map((x) => (x.id === r.id ? { ...x, selected: !x.selected } : x)),
                    })
                  }
                />
                <div className="pscan__row-main">
                  <span className="pscan__row-name">{r.label}</span>
                  {(r.refLow != null || r.refHigh != null) && (
                    <span className="pscan__row-sub">
                      {r.refLow ?? '–'}–{r.refHigh ?? '–'} {r.unit}
                    </span>
                  )}
                </div>
                <div className="pscan__lab-val">
                  <input
                    type="number"
                    step="any"
                    className="ui-input"
                    value={draftVals[r.id] ?? String(r.value)}
                    aria-label={r.label}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDraftVals((d) => ({ ...d, [r.id]: raw }));
                      const v = Number(raw);
                      if (raw.trim() !== '' && Number.isFinite(v)) {
                        onChange({
                          ...lab,
                          results: lab.results.map((x) => (x.id === r.id ? { ...x, value: v } : x)),
                        });
                      }
                    }}
                    onBlur={() => {
                      setDraftVals((d) => {
                        if (!(r.id in d)) return d;
                        const next = { ...d };
                        delete next[r.id];
                        return next;
                      });
                    }}
                  />
                  <span className="pscan__flag" data-flag={r.flag}>{t(`scanner.flag.${r.flag}`)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="sheet__actions">
        <Button type="submit" variant="primary" block disabled={!selectedCount || saving} data-testid="pscan-lab-save">
          <Check className="nav-icon" aria-hidden="true" />
          {saving ? t('scanner.saving') : t('scanner.labSaveBtn', { count: selectedCount })}
        </Button>
      </div>
    </form>
  );
}
