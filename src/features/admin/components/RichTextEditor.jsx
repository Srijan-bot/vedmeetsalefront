import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

const DEFAULT_TOOLBAR = [
  [{ header: [1, 2, 3, false] }],
  ['bold', 'italic', 'underline', 'strike', 'blockquote'],
  [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
  ['link', 'image'],
  ['clean'],
];

// Outside the component: Quill rebuilds the editor whenever this object changes.
const MODULES = { toolbar: DEFAULT_TOOLBAR };

/** Rich text editor. `value` and the argument of `onChange` are HTML. */
export default function RichTextEditor({ value, onChange, placeholder, className, modules = MODULES }) {
  return (
    <ReactQuill
      theme="snow"
      value={value}
      onChange={onChange}
      modules={modules}
      placeholder={placeholder}
      className={className}
    />
  );
}
