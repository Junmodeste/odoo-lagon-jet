import { Component } from "@odoo/owl";
import { registry } from "@web/core/registry";

export class LagonJet extends Component {
    static template = "lagon_jet.LagonJet";
    static props = ["*"];
}

registry.category("actions").add("lagon_jet.race", LagonJet);
