// components/SearchModal.tsx
"use client";

import api, { BASE_URL, error } from "@/app/api";
import { Button, Modal, SearchField, Spinner, Surface } from "@heroui/react";
import { ExternalLinkIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { List, type RowComponentProps } from 'react-window'

type SearchResult = {
    url: string;
    title: string;
    summary: string;
    index: number;
};

type Props = {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    params: Promise<{ path: string[] }>;
};

export default function SearchModal({ isOpen, onOpenChange, params }: Props) {
    const [inputValue, setInputValue] = useState("");
    const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
    const [searching, setSearching] = useState(false);
    const router = useRouter();

    // Reset state when modal closes
    const handleOpenChange = (open: boolean) => {
        if (!open) {
            setInputValue("");
            setSearchResults([]);
            setSearching(false);
        }
        onOpenChange(open);
    };

    useEffect(() => {
        if (!inputValue.trim()) {
            setSearching(false);
            setSearchResults([]);
            return;
        }

        setSearching(true);

        const timeout = setTimeout(async () => {
            const url = new URL(BASE_URL + "search");
            const { path } = await params;
            const isManual = path.includes("Manual");
            const version = path[0] !== "Manual" && path[0] !== "ScriptReference" ? path[0] : "";

            url.searchParams.append("version", version);
            url.searchParams.append("type", isManual ? "1" : "2");
            url.searchParams.append("query", inputValue);

            const response = await api.get(url.toString());
            if (error(response)) return;

            setSearchResults(response.data);
            setSearching(false);
        }, 300);

        return () => clearTimeout(timeout);
    }, [inputValue]);

    const navigate = async (resultUrl: string) => {
        const { path } = await params;
        const searchPath: string[] = [];
        for (const element of path) {
            searchPath.push(element);
            if (element === "Manual" || element === "ScriptReference") break;
        }
        searchPath.push(resultUrl);
        router.push("/" + searchPath.join("/"));
    };

    const hasQuery = inputValue.trim().length > 0;

    return (
        <Modal isOpen={isOpen} onOpenChange={handleOpenChange}>
            <Modal.Backdrop variant="blur">
                <Modal.Container placement="top" scroll="outside">
                    <Modal.Dialog className="min-w-1/2 max-h-[90dvh] flex flex-col">
                        <Modal.CloseTrigger />
                        <Modal.Header>
                            <Modal.Heading>Search the docs</Modal.Heading>
                        </Modal.Header>

                        {/* Search input — shrinks to content, never grows */}
                        <div className="px-6 pb-2 shrink-0">
                            <SearchField
                                name="search"
                                variant="secondary"
                                aria-label="search"
                                value={inputValue}
                                onChange={setInputValue}
                            >
                                <SearchField.Group>
                                    <SearchField.SearchIcon />
                                    <SearchField.Input aria-label="search" placeholder="Search..." />
                                    <SearchField.ClearButton />
                                </SearchField.Group>
                            </SearchField>
                        </div>

                        {/* Results — takes remaining space and scrolls */}
                        <div className="flex flex-col gap-2 items-stretch overflow-y-auto px-6 pb-6 min-h-0 flex-1">
                            {searching && (
                                <div className="flex justify-center py-4">
                                    <Spinner />
                                </div>
                            )}
                            {!searching && 
                                <List
                                rowComponent={RowComponent}
                                rowCount={searchResults.length}
                                rowHeight={64}
                                rowProps={{ searchResults }}
                                />}
                            {!searching && searchResults.length === 0 && hasQuery && (
                                <p className="text-center py-4 text-secondary">No results found</p>
                            )}
                        </div>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
}

function RowComponent({ index, searchResults }: RowComponentProps<{ searchResults: SearchResult[] }>) {
    const router = useRouter();

    return (
        <Surface
            key={searchResults[index].index}
            variant="secondary"
            className="rounded-4xl p-4 w-full flex flex-row items-center justify-between"
        >
            <div className="flex flex-col gap-1">
                <h2 className="text-lg font-bold">{searchResults[index].title}</h2>
                <p>{searchResults[index].summary}</p>
            </div>
            <Button isIconOnly onPress={() => router.push(searchResults[index].url)}>
                <ExternalLinkIcon />
            </Button>
        </Surface>
    );
}