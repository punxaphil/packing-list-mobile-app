import { memo } from "react";
import { useSpace } from "~/providers/SpaceContext.ts";
import { getPackItemChecked } from "~/services/packItemState.ts";
import { AppCheckbox } from "./AppCheckbox.tsx";
import { homeCopy } from "./copy.ts";
import { ItemRowDetails } from "./ItemRowDetails.tsx";
import { ItemRowFrame } from "./ItemRowFrame.tsx";
import { ItemRowHighlight } from "./ItemRowHighlight.tsx";
import { ItemRowMenu } from "./ItemRowMenu.tsx";
import { areRowPropsEqual, type CategoryItemRowProps } from "./itemRowProps.ts";
import { MultiCheckbox } from "./MultiCheckbox.tsx";
import { useToast } from "./Toast.tsx";
import { CHECKBOX_SIZE, homeColors } from "./theme.ts";
import { useDraggableRow } from "./useDraggableRow.tsx";
import { useMeasuredItemRow } from "./useMeasuredItemRow.ts";

const DRAG_GUIDANCE_DURATION = 5000;

export const DragHandle = () => (
  <span className="item-row-drag mdi mdi-drag-vertical" aria-hidden="true" style={{ color: homeColors.muted }} />
);

export const CategoryItemRow = memo((props: CategoryItemRowProps) => {
  const { profile } = useSpace();
  const { show: showToast } = useToast();
  const rowRef = useMeasuredItemRow(props.onLayout);
  const dragHandlers = { onStart: props.onDragStart, onMove: props.onDragMove, onEnd: props.onDragEnd };
  const { wrap, dragging } = useDraggableRow(dragHandlers, { applyTranslation: false });
  const checked = getPackItemChecked(props.item);
  const checkboxProps = {
    id: `item-check-${props.item.id}`,
    disabled: props.checkboxDisabled,
    size: CHECKBOX_SIZE,
    checkedColor: props.checkboxColor,
  };
  return (
    <ItemRowFrame
      rowRef={rowRef}
      columnCount={props.columnCount}
      hasMembers={props.item.members.length > 0}
      isCurrentMatch={props.isCurrentMatch}
      hidden={props.hidden}
      dragging={dragging}
      tinted={props.dragDisabled}
    >
      <ItemRowHighlight opacity={props.highlightOpacity} />
      {props.dragDisabled ? (
        <button
          type="button"
          className="item-row-disabled-handle"
          onClick={() => showToast(homeCopy.dragSingleColumnOnly, DRAG_GUIDANCE_DURATION)}
          aria-label={homeCopy.dragSingleColumnOnly}
        >
          <DragHandle />
        </button>
      ) : (
        wrap(<DragHandle />)
      )}
      <label className="item-row-check-target" htmlFor={checkboxProps.id}>
        {props.item.members.length > 0 ? (
          <MultiCheckbox {...checkboxProps} item={props.item} onToggle={props.onToggleAllMembers} />
        ) : (
          <AppCheckbox
            {...checkboxProps}
            checked={checked}
            label={props.item.name}
            onToggle={() => props.onToggle(props.item)}
          />
        )}
      </label>
      <ItemRowDetails {...props} checked={checked} wrapItemText={profile?.wrapItemText ?? false} />
      <ItemRowMenu {...props} />
    </ItemRowFrame>
  );
}, areRowPropsEqual);
