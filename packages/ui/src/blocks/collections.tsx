import type { ReactElement, ReactNode } from "react";
import {
  Button as RacButton,
  Collection,
  GridList,
  GridListItem,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Tab,
  TabList,
  TabPanel,
  Tabs as RacTabs,
  Toolbar as RacToolbar,
  Tree as RacTree,
  TreeItem,
  TreeItemContent,
  type Selection,
} from "react-aria-components";
import { useI18n } from "../i18n/index.js";
import { Badge } from "./controls.js";

/** The single selected id of a selection, or null when nothing is selected. */
function firstKey(selection: Selection): string | null {
  if (selection === "all") return null;
  const [first] = selection;
  return first === undefined ? null : String(first);
}

/** Selection props shared by List and Tree: single selection that moves with the arrow keys. */
function singleSelection(
  selectedId: string | null | undefined,
  onSelect: ((id: string) => void) | undefined,
): {
  selectionMode: "single";
  selectionBehavior: "replace";
  selectedKeys?: string[];
  onSelectionChange: (selection: Selection) => void;
} {
  return {
    selectionMode: "single",
    selectionBehavior: "replace",
    ...(selectedId !== undefined
      ? { selectedKeys: selectedId === null ? [] : [selectedId] }
      : {}),
    onSelectionChange: (selection) => {
      const id = firstKey(selection);
      if (id !== null) onSelect?.(id);
    },
  };
}

/** List of rows (message list, mailboxes, devices); rows are ListRow. */
export function List<T extends { id: string }>(props: {
  "aria-label": string;
  items: readonly T[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  renderEmpty?: () => ReactNode;
  children: (item: T) => ReactElement;
}): ReactElement {
  const { renderEmpty } = props;
  return (
    <GridList
      className="tm-list"
      aria-label={props["aria-label"]}
      items={props.items}
      {...singleSelection(props.selectedId, props.onSelect)}
      {...(renderEmpty !== undefined
        ? { renderEmptyState: () => renderEmpty() }
        : {})}
    >
      {props.children}
    </GridList>
  );
}

/** One row of a List; its content may run over several lines. */
export function ListRow(props: {
  id: string;
  textValue: string;
  children: ReactNode;
}): ReactElement {
  return (
    <GridListItem
      className="tm-list-row"
      id={props.id}
      textValue={props.textValue}
    >
      {props.children}
    </GridListItem>
  );
}

export interface TreeNode {
  id: string;
  label: string;
  badge?: string;
  children?: readonly TreeNode[];
}

/** Folder tree; arrow keys move, right and left expand and collapse. */
export function Tree(props: {
  "aria-label": string;
  items: readonly TreeNode[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  defaultExpandedIds?: readonly string[];
}): ReactElement {
  return (
    <RacTree
      className="tm-tree"
      aria-label={props["aria-label"]}
      items={props.items}
      {...singleSelection(props.selectedId, props.onSelect)}
      {...(props.defaultExpandedIds !== undefined
        ? { defaultExpandedKeys: props.defaultExpandedIds }
        : {})}
    >
      {(node) => <TreeRow node={node} />}
    </RacTree>
  );
}

function ChevronIcon(): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

/** One row of a Tree with its nested rows. */
export function TreeRow(props: { node: TreeNode }): ReactElement {
  const { node } = props;
  const { t } = useI18n("blocks");
  return (
    <TreeItem className="tm-tree-row" id={node.id} textValue={node.label}>
      <TreeItemContent>
        {({ hasChildItems, isExpanded }) => (
          <div className="tm-tree-row-content">
            {hasChildItems ? (
              <RacButton
                slot="chevron"
                className="tm-tree-chevron"
                aria-label={isExpanded ? t("tree.collapse") : t("tree.expand")}
              >
                <ChevronIcon />
              </RacButton>
            ) : (
              <span className="tm-tree-chevron-space" aria-hidden="true" />
            )}
            <span className="tm-tree-label">{node.label}</span>
            {node.badge !== undefined ? <Badge>{node.badge}</Badge> : null}
          </div>
        )}
      </TreeItemContent>
      {node.children !== undefined ? (
        <Collection items={node.children}>
          {(child) => <TreeRow node={child} />}
        </Collection>
      ) : null}
    </TreeItem>
  );
}

/** Row of buttons; arrow keys move between them. */
export function Toolbar(props: {
  "aria-label": string;
  children: ReactNode;
}): ReactElement {
  return (
    <RacToolbar className="tm-toolbar" aria-label={props["aria-label"]}>
      {props.children}
    </RacToolbar>
  );
}

/** Button that opens a menu; with an icon the label becomes its accessible name. */
export function MenuButton(props: {
  label: string;
  icon?: ReactNode;
  items: readonly { id: string; label: string; destructive?: boolean }[];
  onAction: (id: string) => void;
}): ReactElement {
  const { label, icon, items, onAction } = props;
  return (
    <MenuTrigger>
      {icon !== undefined ? (
        <RacButton className="tm-button" data-variant="icon" aria-label={label}>
          <span className="tm-button-label" aria-hidden="true">
            {icon}
          </span>
        </RacButton>
      ) : (
        <RacButton className="tm-button" data-variant="secondary">
          <span className="tm-button-label">
            {label}
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </span>
        </RacButton>
      )}
      <Popover className="tm-popover tm-menu-popover" placement="bottom start">
        <Menu
          className="tm-menu"
          items={items}
          onAction={(key) => onAction(String(key))}
        >
          {(item) => (
            <MenuItem
              className="tm-menu-item"
              id={item.id}
              textValue={item.label}
              {...(item.destructive === true
                ? { "data-variant": "destructive" }
                : {})}
            >
              {item.label}
            </MenuItem>
          )}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/** Tabs with their panels; arrow keys move between tabs. */
export function Tabs(props: {
  "aria-label": string;
  tabs: readonly { id: string; label: string; content: ReactNode }[];
  selectedId?: string;
  onSelect?: (id: string) => void;
}): ReactElement {
  const { tabs, selectedId, onSelect } = props;
  return (
    <RacTabs
      className="tm-tabs"
      {...(selectedId !== undefined ? { selectedKey: selectedId } : {})}
      onSelectionChange={(key) => onSelect?.(String(key))}
    >
      <TabList
        className="tm-tab-list"
        aria-label={props["aria-label"]}
        items={tabs}
      >
        {(tab) => (
          <Tab className="tm-tab" id={tab.id}>
            {tab.label}
          </Tab>
        )}
      </TabList>
      <Collection items={tabs}>
        {(tab) => (
          <TabPanel className="tm-tab-panel" id={tab.id}>
            {tab.content}
          </TabPanel>
        )}
      </Collection>
    </RacTabs>
  );
}
