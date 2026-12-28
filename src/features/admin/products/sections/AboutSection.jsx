import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import Button from '@/components/Button';
import { env } from '@/config/env';
import { InputField, TextAreaField } from '@/features/admin/components/fields';
import { LABEL } from '@/features/admin/components/formStyles';
import RichTextEditor from '@/features/admin/components/RichTextEditor';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { generateProductContent } from '@/lib/gemini';
import { stripHtml } from '@/lib/products';
import DraftModal from './DraftModal';
import Section from './Section';

/** Google shows about this many characters of the introduction. */
const INTRO_LENGTH = 160;

// Outside the component: Quill rebuilds the editor whenever this object changes.
const EDITOR_MODULES = {
  toolbar: [[{ header: [2, 3, false] }], ['bold', 'italic'], [{ list: 'bullet' }, { list: 'ordered' }], ['link', 'clean']],
};

const isBlank = (text) => !stripHtml(text);
const getNames = (ids, options) => options.filter(({ id }) => ids.includes(id)).map(({ name }) => name.trim()).join(', ');

export default function AboutSection({ form, options, canDraft }) {
  const { notify, notifyError } = useFeedback();
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState(null); // texts waiting for a choice
  const { values, field, change } = form;

  const isFilled = (name) => !isBlank(values[name]);

  async function writeDraft() {
    setDrafting(true);
    try {
      const answer = await generateProductContent({
        name: values.name,
        brand: values.brand.trim(),
        categoryName: getNames(values.category, options.categories),
        concernName: getNames(values.concern, options.concerns),
      });
      const texts = Object.fromEntries(Object.entries(answer).filter(([name]) => name in values));
      if (Object.keys(texts).some(isFilled)) setDraft(texts); // never replaces typed text without asking
      else putInForm(texts);
    } catch (error) {
      console.error('Error writing a draft:', error);
      notifyError(
        error.message?.includes('AI key')
          ? error.message
          : 'The AI service is too busy just now. Try again in a minute, or type the texts yourself.',
      );
    } finally {
      setDrafting(false);
    }
  }

  function putInForm(texts) {
    change(texts);
    setDraft(null);
    notify('Draft added to the form. Check every line against the pack before you save.');
  }
  return (
    <Section
      part="about"
      title="About the product"
      action={
        canDraft && env.geminiApiKey && (
          <Button type="button" variant="outline" size="sm" onClick={writeDraft} disabled={drafting || !values.name.trim()}>
            <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" /> {drafting ? 'Writing…' : 'Write a draft for me'}
          </Button>
        )
      }
    >
      <InputField {...field('name')} label="Name" hint="As printed on the pack" />
      <TextAreaField
        {...field('meta_description')}
        label="Short introduction"
        rows="2"
        hint={`One sentence under the name, also shown by Google. ${values.meta_description.length} of about ${INTRO_LENGTH} characters.`}
      />
      <div>
        <span className={LABEL}>Description</span>
        <RichTextEditor
          value={values.description}
          // Quill also reports its own tidying of the HTML. Only what a person changes counts.
          onChange={(html, _delta, source) => source === 'user' && change({ description: html })}
          modules={EDITOR_MODULES}
          placeholder="What it is, who it is for and what makes it good"
          className="product-editor"
        />
      </div>
      {draft && <DraftModal draft={draft} isFilled={isFilled} onUse={putInForm} onClose={() => setDraft(null)} />}
    </Section>
  );
}
