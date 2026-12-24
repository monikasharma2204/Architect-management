import { SelectField } from '../../components/form/Field'
import { createDiscipline, createFolder } from '../../services/drawings.service'
import InlineAdd from './InlineAdd'

/** Folder box of the upload forms, with "New folder" in place. */
export function FolderField({ project, folders, value, onChange, onAdded }) {
  return (
    <div>
      <SelectField
        label="Folder (optional)"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Not in a folder"
        options={folders.map((f) => ({ value: f.id, label: f.name }))}
      />
      <InlineAdd
        label="New folder"
        fields={[{ key: 'name', label: 'Folder name', hint: 'For example Ground floor', maxLength: 80 }]}
        onAdd={async ({ name }) => {
          const folder = await createFolder(project.id, name)
          onAdded()
          onChange(folder.id)
        }}
      />
    </div>
  )
}

/** Discipline box of the upload forms. People who manage the list can add to it in place. */
export function DisciplineField({ disciplines, value, onChange, canAdd, onAdded, ...select }) {
  return (
    <div>
      <SelectField {...select} value={value} onChange={(e) => onChange(e.target.value)} options={disciplines.map((d) => ({ value: d.id, label: d.name }))} />
      {canAdd && (
        <InlineAdd
          label="New discipline"
          fields={DISCIPLINE_FIELDS}
          onAdd={async (values) => {
            const discipline = await createDiscipline(values)
            onAdded()
            onChange(discipline.id)
          }}
        />
      )}
    </div>
  )
}

const DISCIPLINE_FIELDS = [
  { key: 'name', label: 'Discipline name', hint: 'For example Solar', maxLength: 60 },
  { key: 'code', label: 'Short code', hint: 'Starts the drawing number, for example SOL', maxLength: 6 },
]
