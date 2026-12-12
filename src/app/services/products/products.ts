import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root',
})
export class Products {

  constructor(private http:HttpClient){}

  url: string = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQJ1Y1Y_o9k82WbKPeaywgZ9j5yQXPfC1jEW8DNzWOjhYzLwWrEdvx7ILATOREiDinorUnNg160BhuW/pub?output=csv";

  getData() {
    return this.http.get(this.url, { responseType: 'text' })
  }

  csvToJson(csv: string) {
    if (!csv || !csv.trim()) return [];
    const lines = csv.trim().split('\n');
    if (lines.length === 0) return [];

    const headers = this.parseCsvLine(lines[0]).map(h => h.replace(/^"|"$/g, '').trim());

    return lines.slice(1).map(line => {
      if (!line.trim()) return null;
      const values = this.parseCsvLine(line);
      const obj: any = {};

      headers.forEach((header, index) => {
        let val = values[index] ?? '';
        val = val.replace(/^"|"$/g, '').trim();
        obj[header] = val;
      });

      return obj;
    }).filter(item => item !== null && item.Nombre);
  }

  private parseCsvLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  }
  
}
