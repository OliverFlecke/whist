import { fixtureView } from "../../src/ui/fixture.js";
import { Table } from "../../src/ui/Table.js";

export default function TablePage() {
	return <Table view={fixtureView()} />;
}
