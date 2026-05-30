"use client";

import api, { BASE_URL, error } from "@/app/api";
import {
  Button,
  Link,
  Modal,
  SearchField,
  Separator,
  Spinner,
  Surface,
  Tooltip
} from "@heroui/react";
import hljs from "highlight.js";
import {
  ArrowUpDownIcon,
  ChevronDownIcon,
  CopyIcon,
  ExternalLinkIcon,
  SearchIcon,
  SettingsIcon,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NodeRendererProps, Tree, TreeApi } from "react-arborist";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import csharp from "react-syntax-highlighter/dist/esm/languages/hljs/csharp";
import { nightOwl as codeTheme } from "react-syntax-highlighter/dist/esm/styles/prism";
import remarkGfm from "remark-gfm";
import { v4 as uuid } from "uuid";
import SearchModal from "../search-modal";

hljs.registerLanguage("csharp", csharp);

type UnityTreeNode = {
  link: string;
  title: string;
  children: UnityTreeNode[];
};

type ArboristTreeNode = {
  id: string;
  name: string;
  children: ArboristTreeNode[] | null;
  link: string;
};

type SearchResult = {
  url: string,
  title: string,
  summary: string,
  index: number,
}

export default function ({ params }: { params: Promise<{ path: string[] }> }) {
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [switchButtonLink, setSwitchButtonLink] = useState("");
  const [toc, setToc] = useState<ArboristTreeNode[]>([]);
  const [sidebarHeight, setSidebarHeight] = useState(0);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchTextInput, setSearchTextInput] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const sidebarRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<TreeApi<ArboristTreeNode>>(null);

  const router = useRouter();

  useEffect(() => {
    (async () => {
      const { path } = await params;
      const response = await api.get(`/${path.join("/")}`);
      if (error(response)) return;

      const markdown = response.data.Markdown as string;
      setMarkdown(markdown.replace(/[\r\n]+\/[\r\n]+/, " - "));
      setSwitchButtonLink(response.data.SwitchButtonLink);

      const normalizeTree = (nodes: UnityTreeNode[]): ArboristTreeNode[] => {
        return nodes.map((node) => {
          return {
            id: !node.link?.trim() || node.link == "null" ? uuid() : node.link,
            name: node.title,
            link: node.link ?? null,
            children: node.children ? normalizeTree(node.children) : null,
          };
        });
      };

      setToc(normalizeTree(JSON.parse(response.data.Toc).children));
    })();
  }, []);

  useEffect(() => {
    if (toc.length == 0) return;

    (async () => {
      const focus = (id: string) => {
        treeRef.current?.openParents(id);
        treeRef.current?.focus(id);
        treeRef.current?.scrollTo(id, "center");
      };

      const { path } = await params;
      let nodeId = path[path.length - 1].split(".html")[0];

      let nodes = nodeId.split(".");
      nodes.pop();
      focus(nodes.join("."));

      nodes = nodeId.split("-");
      nodes.pop();
      focus(nodes.join("."));

      focus(nodeId);
    })();
  }, [toc]);

  useEffect(() => {
    const resize = () => {
      if (!sidebarRef.current) return;
      setSidebarHeight(sidebarRef.current.offsetHeight);
    };

    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useEffect(() => {
    if (!searchText) {
      setSearching(false);
      return;
    }

    setSearching(true);

    const timeout = setTimeout(async () => {
      const url = new URL(BASE_URL + "search");

      const { path } = await params;

      const isManual = path.find((element) => element == "Manual") != null;
      const version = (path[0] != "Manual" && path[0] != "ScriptReference") ? path[0] : "";

      url.searchParams.append("version", version);
      url.searchParams.append("type", isManual ? "1" : "2");
      url.searchParams.append("query", searchText);

      const response = await api.get(url.toString());
      if (error(response)) return;

      console.log(response.data);

      setSearchResults(response.data);
      setSearching(false);
    }, 300);

    return () => clearTimeout(timeout);
  }, [searchText])

  const TreeNode = ({ node, style, dragHandle }: NodeRendererProps<any>) => {
    return (
      <div
        style={style}
        ref={dragHandle}
        className="flex flex-row flex-nowrap items-center link h-full mr-8 min-w-0"
      >
        <Separator orientation="vertical" />
        {!node.isLeaf ? (
          <ChevronDownIcon
            className="cursor-pointer p-2"
            onClick={() => node.toggle()}
            width={28}
            height={28}
            style={{
              transform: `rotate(${node.isOpen ? "0" : "-90"}deg)`,
            }}
          />
        ) : false}

        {node.data.link != "null" ? (
          <Link
            href={node.data.link}
            style={{ paddingLeft: node.isLeaf ? 28 : 0 }}
            className="underline truncate min-w-0 flex-1"
          >
            {node.data.name}
            <Link.Icon />
          </Link>
        ) : (
          <div
            onClick={() => node.toggle()}
            className="truncate min-w-0"
          >
            {node.data.name}
          </div>
        )}
      </div>
    );
  };

  if (toc == null) {
    return (
      <main className="w-full h-screen flex items-center justify-center">
        <Spinner />
      </main>
    );
  }

  return (
    <main className="h-screen w-full flex flex-col items-stretch">
      <SearchModal
        isOpen={searchModalOpen}
        onOpenChange={setSearchModalOpen}
        params={params}
      />

      <div id="navbar-container" className="w-full p-4 flex flex-row items-center justify-between">
        <Image
          src={"/logo.avif"}
          width={0}
          height={0}
          sizes={"100%"}
          className="w-38 p-4 h-auto invert-100"
          alt="logo"
        />

        <div id="navbar" className="gap-4 flex flex-row">
          <Tooltip delay={500} closeDelay={0}>
            <Button
              size="lg"
              isIconOnly
              variant="secondary"
              onPress={() => setSearchModalOpen(true)}
            >
              <SearchIcon />
            </Button>
            <Tooltip.Content>Search Docs</Tooltip.Content>
          </Tooltip>

          <Tooltip delay={500} closeDelay={0}>
            <Button
              isDisabled={switchButtonLink.length == 0}
              size="lg"
              isIconOnly
              variant="secondary"
              onPress={async () => {
                router.push(switchButtonLink);
              }}
            >
              <ArrowUpDownIcon />
            </Button>
            <Tooltip.Content>Switch to Scripting API</Tooltip.Content>
          </Tooltip>

          <Tooltip delay={500} closeDelay={0}>
            <Button
              size="lg"
              isIconOnly
              variant="secondary"
              onPress={() => window.open("https://unity.com/games", "_blank")}
            >
              <ExternalLinkIcon />
            </Button>
            <Tooltip.Content>Go to Unity</Tooltip.Content>
          </Tooltip>


          <Tooltip delay={500} closeDelay={0}>
            <Button size="lg" isIconOnly variant="secondary">
              <SettingsIcon />
            </Button>
            <Tooltip.Content>Settings</Tooltip.Content>
          </Tooltip>

        </div>
      </div>
      <Separator />
      <div className="flex flex-row flex-1 overflow-hidden">

        <div id="sidebar" className="flex h-full w-1/4">
          <div className="flex flex-col flex-1 h-full">
            <div ref={sidebarRef} className="grow">
              <Tree
                ref={treeRef}
                width={"100%"}
                data={toc}
                height={sidebarHeight}
                openByDefault={false}
                rowHeight={36}
                disableDrag
                disableDrop
                disableEdit
                disableMultiSelection
                disableSelect
              >
                {TreeNode}
              </Tree>
            </div>
          </div>
        </div>

        <div
          id="content"
          className="p-16 grow prose dark:prose-invert max-w-none overflow-y-auto flex-1"
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              code({ node, className, children, ...props }) {
                const match = /language-(\w+)/.exec(className || "");
                const code = String(children).replace(/\n$/, "");
                const isBlock = code.includes("\n");

                // Explicit language or fall back to autodetect
                const language =
                  match?.[1] ??
                  hljs.highlightAuto(code, [
                    "csharp",
                    "javascript",
                    "typescript",
                    "python",
                    "bash",
                    "json",
                    "xml",
                    "sql",
                  ]).language ??
                  "plaintext";

                return isBlock ? (
                  <div className="relative">
                    <Button
                      isIconOnly
                      className={"absolute top-2 right-2"}
                      onPress={() => navigator.clipboard.writeText(code)}
                    >
                      <CopyIcon />
                    </Button>
                    <SyntaxHighlighter
                      language={language}
                      style={codeTheme}
                      PreTag="div"
                      showLineNumbers={true}
                      wrapLines={true}
                    >
                      {code}
                    </SyntaxHighlighter>
                  </div>
                ) : (
                  <code className={className} {...props}>
                    {children}
                  </code>
                );
              },
            }}
          >
            {markdown}
          </ReactMarkdown>
          <div className="h-64" />
        </div>
      </div>
    </main >
  );
}
