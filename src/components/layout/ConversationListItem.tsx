import { useEffect, useRef, useState } from 'react'
import type { ConversationMeta } from '@/lib/persistence/repository'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'

interface ConversationListItemProps {
  conversation: ConversationMeta
  isActive: boolean
  disabled: boolean
  onSelect: (id: string) => void
  onRename: (id: string, title: string) => void
  onDelete: (id: string) => void
}

function formatUpdatedAt(timestamp: number): string {
  return new Date(timestamp).toLocaleString('es', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ConversationListItem({
  conversation,
  isActive,
  disabled,
  onSelect,
  onRename,
  onDelete,
}: ConversationListItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(conversation.title)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isEditing) setEditTitle(conversation.title)
  }, [conversation.title, isEditing])

  useEffect(() => {
    if (isEditing) inputRef.current?.focus()
  }, [isEditing])

  const commitRename = () => {
    const trimmed = editTitle.trim()
    if (trimmed && trimmed !== conversation.title) {
      onRename(conversation.id, trimmed)
    } else {
      setEditTitle(conversation.title)
    }
    setIsEditing(false)
  }

  return (
    <>
      <li
        className={`conversation-list-item${isActive ? ' is-active' : ''}`}
        aria-current={isActive ? 'true' : undefined}
      >
        <button
          type="button"
          className="conversation-list-item__select"
          disabled={disabled || isActive}
          onClick={() => onSelect(conversation.id)}
        >
          {isActive && <span className="conversation-list-item__indicator" aria-hidden="true" />}
          <span className="conversation-list-item__body">
            {isEditing ? (
              <input
                ref={inputRef}
                className="conversation-list-item__title-input"
                value={editTitle}
                disabled={disabled}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setEditTitle(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    commitRename()
                  }
                  if (e.key === 'Escape') {
                    setEditTitle(conversation.title)
                    setIsEditing(false)
                  }
                }}
              />
            ) : (
              <span
                className="conversation-list-item__title"
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  if (!disabled) setIsEditing(true)
                }}
                title="Doble clic para renombrar"
              >
                {conversation.title}
              </span>
            )}
            <span className="conversation-list-item__date">
              {formatUpdatedAt(conversation.updatedAt)}
            </span>
          </span>
        </button>
        <button
          type="button"
          className="btn btn-icon conversation-list-item__edit"
          disabled={disabled}
          aria-label={`Renombrar ${conversation.title}`}
          onClick={() => setIsEditing(true)}
        >
          ✎
        </button>
        <button
          type="button"
          className="btn btn-icon conversation-list-item__delete"
          disabled={disabled}
          aria-label={`Eliminar ${conversation.title}`}
          onClick={() => setDeleteConfirm(true)}
        >
          ×
        </button>
      </li>
      <ConfirmDialog
        open={deleteConfirm}
        title="Eliminar conversación"
        message={`¿Eliminar «${conversation.title}»? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={() => {
          onDelete(conversation.id)
          setDeleteConfirm(false)
        }}
        onCancel={() => setDeleteConfirm(false)}
      />
    </>
  )
}
