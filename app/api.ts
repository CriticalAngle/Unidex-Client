import { toast } from "@heroui/react";
import axios, { AxiosResponse } from "axios";

export const BASE_URL = process.env.NODE_ENV === 'production' ? 'https://api.unidexdocs.com/' : 'http://localhost:8080/';

const api = axios.create({
    baseURL: BASE_URL,
    validateStatus: () => true,
});

export function error(response: AxiosResponse, router?: any) {
    if (response.data.type !== undefined) {
        toast(response.data.message);

        console.log(response.data);

        if (response.status === 401) {
            router?.push('/login');
        } else if (response.status === 402) {
            router?.push('/account');
        }
        
        return true;
    }

    return false;
}

export default api;